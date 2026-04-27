import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, AlertTriangle, ShieldAlert, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';
import { useTraining } from '../context/TrainingContext';
import { useToast } from '../context/ToastContext';
import { format, parseISO } from 'date-fns';

const getRiskStyle = (riskLevel) => {
    if (riskLevel === 'high') return 'badge-danger';
    if (riskLevel === 'medium') return 'badge-warning';
    return 'badge-neutral';
};

export const TrainingCenter = () => {
    const { t } = useTranslation();
    const { modules, getModuleStatus, completeTrainingModule, getQuestionsForModule } = useTraining();
    const { success, error } = useToast();
    const [expandedId, setExpandedId] = useState(null);
    const [quizState, setQuizState] = useState({ moduleId: null, answers: {}, submitted: false });

    // Reset quiz when closing or completing
    const closeQuiz = () => setQuizState({ moduleId: null, answers: {}, submitted: false });

    const handleAnswer = (questionKey, optionIndex) => {
        setQuizState(prev => ({
            ...prev,
            answers: { ...prev.answers, [questionKey]: optionIndex }
        }));
    };

    const handleStartQuiz = (moduleId) => {
        setExpandedId(moduleId); // Ensure details are open
        setQuizState({ moduleId, answers: {}, submitted: false });
    };

    const submitQuiz = async (moduleId) => {
        const module = modules.find(m => m.id === moduleId);
        if (!module) return;

        const questions = getQuestionsForModule(module.slug);

        // Prevent submission if no questions found
        if (questions.length === 0) {
            error(t('training.quiz.failure'));
            return;
        }

        // Validate all answered
        const allAnswered = questions.every(q => quizState.answers[q.question_key] !== undefined);

        if (!allAnswered) {
            error(t('training.quiz.failure'));
            return;
        }

        const allCorrect = questions.every(q => quizState.answers[q.question_key] === q.correct_index);

        setQuizState(prev => ({ ...prev, submitted: true }));

        if (allCorrect) {
            try {
                await completeTrainingModule(moduleId);
                success(t('training.quiz.success'));
                // Close after short delay? Or let user see success state.
                setTimeout(closeQuiz, 2000);
            } catch (err) {
                console.error(err);
                error(t('common.error_occurred'));
            }
        } else {
            error(t('training.quiz.failure'));
        }
    };

    return (
        <div className="animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div className="space-y-2">
                    <h1 className="text-h1">Competence & Instruction Records</h1>
                    <p className="text-sub text-lg max-w-2xl">Track staff competency, instructional readiness, and mandatory practical-science training.</p>
                </div>
            </div>

            {modules.length === 0 ? (
                <div className="p-10 text-center text-gray-400">{t('training.empty')}</div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {modules.map((module) => {
                        const status = getModuleStatus(module);
                        const isExpanded = expandedId === module.id;
                        const isQuizActive = quizState.moduleId === module.id;
                        const questions = getQuestionsForModule(module.slug);

                        const title = module.titleKey ? t(module.titleKey) : module.slug;
                        const summary = module.summaryKey ? t(module.summaryKey) : '';
                        const sections = module.contentKey
                            ? t(module.contentKey, { returnObjects: true, defaultValue: [] })
                            : [];
                        const completionDate = status.completedAt ? format(parseISO(status.completedAt), 'MMM d, yyyy') : null;
                        const expiryDate = status.expiresAt ? format(parseISO(status.expiresAt), 'MMM d, yyyy') : null;

                        return (
                            <div key={module.id} className="card p-6 m-0 border border-gray-100 hover:border-gray-200 transition-colors">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-grow">
                                        <div className="flex flex-wrap items-center gap-2 mb-3">
                                            <span className={clsx('badge', getRiskStyle(module.riskLevel))}>
                                                {t(`training.risk.${module.riskLevel}`)}
                                            </span>
                                            {status.required && !status.completed && (
                                                <span className="badge badge-warning">{t('training.status.required')}</span>
                                            )}
                                            {status.completed && !status.expired && (
                                                <span className="badge badge-success">{t('training.status.complete')}</span>
                                            )}
                                            {status.expired && (
                                                <span className="badge badge-danger">{t('training.status.expired')}</span>
                                            )}
                                        </div>
                                        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
                                        {summary && <p className="text-sm text-gray-500 mt-1">{summary}</p>}
                                        <div className="text-xs text-gray-400 mt-2 flex flex-wrap gap-3">
                                            {completionDate && (
                                                <span>{t('training.status.completed_on', { date: completionDate })}</span>
                                            )}
                                            {expiryDate && (
                                                <span>{t('training.status.expires_on', { date: expiryDate })}</span>
                                            )}
                                        </div>
                                    </div>
                                    <button
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => setExpandedId(isExpanded ? null : module.id)}
                                    >
                                        {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                    </button>
                                </div>

                                {isExpanded && (
                                    <div className="mt-6 pt-6 border-t border-gray-100 animate-fade-in">
                                        {isQuizActive ? (
                                            <div className="bg-indigo-50/50 rounded-lg p-6 border border-indigo-100">
                                                <div className="flex justify-between items-center mb-4">
                                                    <h4 className="font-semibold text-indigo-900">{t('training.quiz.title')}</h4>
                                                    <button onClick={closeQuiz} className="text-xs text-gray-500 hover:text-gray-700">Cancel</button>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-6">{t('training.quiz.instruction')}</p>

                                                <div className="space-y-6">
                                                    {questions.map((q, qIdx) => {
                                                        const options = t(q.options_key, { returnObjects: true });
                                                        const questionText = t(q.question_key);
                                                        const selected = quizState.answers[q.question_key];
                                                        const isCorrect = selected === q.correct_index;

                                                        return (
                                                            <div key={q.id} className="space-y-3">
                                                                <p className="font-medium text-gray-900 text-sm">{qIdx + 1}. {questionText}</p>
                                                                <div className="space-y-2 pl-2">
                                                                    {Array.isArray(options) && options.map((opt, oIdx) => (
                                                                        <label key={oIdx} className="flex items-center gap-3 cursor-pointer group">
                                                                            <input
                                                                                type="radio"
                                                                                name={q.id}
                                                                                className="w-4 h-4 text-indigo-600 border-gray-300 focus:ring-indigo-500"
                                                                                checked={selected === oIdx}
                                                                                onChange={() => handleAnswer(q.question_key, oIdx)}
                                                                                disabled={quizState.submitted && isCorrect}
                                                                            />
                                                                            <span className={clsx(
                                                                                "text-sm group-hover:text-gray-900 transition-colors",
                                                                                quizState.submitted && oIdx === q.correct_index ? "text-green-600 font-medium" :
                                                                                    quizState.submitted && selected === oIdx && !isCorrect ? "text-red-500" : "text-gray-600"
                                                                            )}>
                                                                                {opt}
                                                                            </span>
                                                                            {quizState.submitted && oIdx === q.correct_index && (
                                                                                <CheckCircle2 size={14} className="text-green-500 ml-auto" />
                                                                            )}
                                                                        </label>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                <div className="mt-8 flex justify-end">
                                                    <button
                                                        className="btn btn-primary w-full md:w-auto"
                                                        onClick={() => submitQuiz(module.id)}
                                                        disabled={quizState.submitted && Object.keys(quizState.answers).every(k => {
                                                            const q = questions.find(q => q.question_key === k);
                                                            return quizState.answers[k] === q.correct_index;
                                                        })}
                                                    >
                                                        {quizState.submitted ? t('training.quiz.try_again') : t('training.actions.submit_quiz')}
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <>
                                                {Array.isArray(sections) && sections.length > 0 && (
                                                    <div className="space-y-4 mb-6">
                                                        {sections.map((section, index) => (
                                                            <div key={`${module.id}-section-${index}`} className="rounded-lg bg-gray-50 p-4">
                                                                {section.title && (
                                                                    <div className="text-sm font-semibold text-gray-900 mb-1">
                                                                        {section.title}
                                                                    </div>
                                                                )}
                                                                {section.body && (
                                                                    <div className="text-xs text-gray-600 mb-2">{section.body}</div>
                                                                )}
                                                                {Array.isArray(section.bullets) && section.bullets.length > 0 && (
                                                                    <ul className="list-disc pl-5 text-xs text-gray-600 space-y-1">
                                                                        {section.bullets.map((bullet, bulletIndex) => (
                                                                            <li key={`${module.id}-${index}-${bulletIndex}`}>{bullet}</li>
                                                                        ))}
                                                                    </ul>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}

                                                <div className="flex flex-wrap items-center gap-3">
                                                    <button
                                                        className="btn btn-primary"
                                                        onClick={() => handleStartQuiz(module.id)}
                                                        disabled={status.completed && !status.expired}
                                                    >
                                                        {status.expired ? (
                                                            <>
                                                                <AlertTriangle size={14} className="mr-2" /> {t('training.actions.renew')}
                                                            </>
                                                        ) : status.completed ? (
                                                            <>
                                                                <CheckCircle2 size={14} className="mr-2" /> {t('training.status.complete')}
                                                            </>
                                                        ) : (
                                                            <>
                                                                <ShieldAlert size={14} className="mr-2" /> {t('training.actions.take_quiz')}
                                                            </>
                                                        )}
                                                    </button>
                                                    {status.required && !status.completed && (
                                                        <span className="text-xs text-amber-600 font-semibold">{t('training.status.required_hint')}</span>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};
