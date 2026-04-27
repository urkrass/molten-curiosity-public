import React from 'react';
import { useTranslation } from 'react-i18next';
import { Shield, Beaker, AlertOctagon, BookOpen, ExternalLink, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export const OnboardingGuide = () => {
    const { t } = useTranslation();

    const sections = [
        {
            key: 'safety',
            icon: Shield,
            color: 'text-blue-600',
            bg: 'bg-blue-50',
            link: '/safety'
        },
        {
            key: 'inventory',
            icon: Beaker,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
            link: '/inventory'
        },
        {
            key: 'emergency',
            icon: AlertOctagon,
            color: 'text-red-600',
            bg: 'bg-red-50',
            link: '/emergency'
        }
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="card p-8 bg-gradient-to-r from-indigo-50 to-white border-indigo-100">
                <div className="flex flex-col md:flex-row gap-6 items-start">
                    <div className="p-3 bg-white rounded-xl shadow-sm border border-indigo-100 text-indigo-600">
                        <BookOpen size={32} />
                    </div>
                    <div>
                        <h2 className="text-xl font-bold text-gray-900 mb-2">{t('onboarding.guide.welcome.title')}</h2>
                        <p className="text-gray-600 leading-relaxed max-w-3xl">
                            {t('onboarding.guide.welcome.description')}
                        </p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {sections.map((section) => (
                    <div key={section.key} className="card p-6 flex flex-col hover:shadow-md transition-shadow duration-200">
                        <div className="flex items-center gap-4 mb-4">
                            <div className={`p-3 rounded-lg ${section.bg} ${section.color}`}>
                                <section.icon size={24} />
                            </div>
                            <h3 className="font-semibold text-gray-900">
                                {t(`onboarding.guide.${section.key}.title`)}
                            </h3>
                        </div>

                        <p className="text-sm text-gray-500 mb-6 flex-grow leading-relaxed">
                            {t(`onboarding.guide.${section.key}.description`)}
                        </p>

                        <Link
                            to={section.link}
                            className={`flex items-center text-sm font-medium ${section.color} hover:opacity-80 transition-opacity mt-auto group`}
                        >
                            {t(`onboarding.guide.${section.key}.action`)}
                            <ChevronRight size={16} className="ml-1 transform group-hover:translate-x-1 transition-transform" />
                        </Link>
                    </div>
                ))}
            </div>

            <div className="pt-8 border-t border-gray-100">
                <h3 className="text-lg font-bold text-gray-900 mb-6">{t('onboarding.guide.extended.features.title')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                        <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                {t('onboarding.guide.extended.lims.title')}
                            </h4>
                            <p className="text-sm text-gray-600 leading-relaxed pl-4 border-l-2 border-gray-50">
                                {t('onboarding.guide.extended.lims.content')}
                            </p>
                        </div>
                        <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                {t('onboarding.guide.extended.architecture.title')}
                            </h4>
                            <p className="text-sm text-gray-600 leading-relaxed pl-4 border-l-2 border-gray-50">
                                {t('onboarding.guide.extended.architecture.content')}
                            </p>
                        </div>
                    </div>
                    <div className="space-y-6">
                        <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                {t('onboarding.guide.extended.features.title')}
                            </h4>
                            <p className="text-sm text-gray-600 leading-relaxed pl-4 border-l-2 border-gray-50">
                                {t('onboarding.guide.extended.features.content')}
                            </p>
                        </div>
                        <div>
                            <h4 className="font-semibold text-gray-900 mb-2 flex items-center gap-2">
                                <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                                {t('onboarding.guide.extended.workflow.title')}
                            </h4>
                            <p className="text-sm text-gray-600 leading-relaxed pl-4 border-l-2 border-gray-50 whitespace-pre-line">
                                {t('onboarding.guide.extended.workflow.content')}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
