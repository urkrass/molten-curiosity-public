import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { FlaskConical, Lock, User, AlertCircle } from 'lucide-react';
import { Card, CardBody, Input, Button, CardHeader, Divider, CardFooter } from "@nextui-org/react";
import { BackgroundBeams } from "./ui/BackgroundBeams";
import { useTranslation } from 'react-i18next';
import { LanguageSwitcher } from './LanguageSwitcher';
import { isSupabaseEnabled, supabaseConfigIssue } from '../lib/supabase';

export const Login = () => {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const { login } = useAuth();
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setMessage('');
        setIsLoading(true);

        // Simulate network delay for effect
        await new Promise(r => setTimeout(r, 600));

        const result = await login(email, password);

        if (!result.success) {
            setError(result.message);
        } else {
            navigate('/dashboard');
        }

        setIsLoading(false);
    };

    return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 relative overflow-hidden bg-slate-950">
            <BackgroundBeams />

            <div className="absolute top-4 right-4 z-50 w-48">
                <LanguageSwitcher direction="down" />
            </div>

            <Card className="w-full max-w-sm z-10 shadow-2xl">
                <CardHeader className="flex flex-col gap-3 pb-8 pt-8">
                    <div className="p-3 bg-indigo-100 rounded-xl text-indigo-600 mb-2">
                        <FlaskConical size={32} />
                    </div>
                    <div className="flex flex-col items-center">
                        <h1 className="text-2xl font-bold text-slate-800">
                            {t('auth.welcome_back')}
                        </h1>
                        <p className="text-small text-default-500">
                            {t('auth.sign_in_subtitle')}
                        </p>
                    </div>
                </CardHeader>

                <Divider />

                <CardBody className="gap-4 py-8 px-8">
                    {!isSupabaseEnabled && (
                        <div className="bg-warning-50 text-warning-700 text-sm p-3 rounded-lg flex items-start gap-2 mb-2">
                            <AlertCircle size={16} className="mt-0.5 shrink-0" />
                            <span>{supabaseConfigIssue}</span>
                        </div>
                    )}
                    {error && (
                        <div className="bg-danger-50 text-danger text-sm p-3 rounded-lg flex items-center gap-2 mb-2">
                            <AlertCircle size={16} />
                            {error}
                        </div>
                    )}
                    {message && (
                        <div className="bg-success-50 text-success text-sm p-3 rounded-lg flex items-center gap-2 mb-2">
                            <AlertCircle size={16} />
                            {message}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                        <Input
                            type="email"
                            label={t('auth.email_label', { defaultValue: 'Email' })}
                            placeholder={t('auth.email_placeholder', { defaultValue: 'name@example.com' })}
                            value={email}
                            onValueChange={setEmail}
                            startContent={<User className="text-default-400 pointer-events-none flex-shrink-0" size={18} />}
                            variant="bordered"
                            color="primary"
                            isRequired
                            data-testid="login-email"
                            classNames={{
                                label: "text-black/50 dark:text-white/90",
                                input: [
                                    "bg-transparent",
                                    "text-black/90 dark:text-white/90",
                                    "placeholder:text-default-700/50 dark:placeholder:text-white/60",
                                ],
                                innerWrapper: "bg-transparent",
                                inputWrapper: [
                                    "shadow-none",
                                    "bg-default-100",
                                    "dark:bg-default-50",
                                    "backdrop-blur-xl",
                                    "backdrop-saturate-200",
                                    "hover:bg-default-200/70",
                                    "group-data-[focus=true]:bg-default-200/50",
                                    "dark:group-data-[focus=true]:bg-default-50/60",
                                    "!cursor-text",
                                ],
                            }}
                        />

                        <Input
                            type="password"
                            label={t('auth.password_label')}
                            placeholder={t('auth.password_placeholder')}
                            value={password}
                            onValueChange={setPassword}
                            startContent={<Lock className="text-default-400 pointer-events-none flex-shrink-0" size={18} />}
                            variant="bordered"
                            color="primary"
                            data-testid="login-password"
                            classNames={{
                                label: "text-black/50 dark:text-white/90",
                                inputWrapper: [
                                    "bg-default-100",
                                    "shadow-none"
                                ]
                            }}
                        />

                        <Button
                            color="primary"
                            type="submit"
                            isLoading={isLoading}
                            isDisabled={!isSupabaseEnabled}
                            className="w-full font-semibold mt-2 shadow-lg shadow-indigo-500/30"
                            size="lg"
                            data-testid="login-submit"
                        >
                            {t('auth.sign_in_button')}
                        </Button>
                    </form>
                </CardBody>

                <Divider />

                <CardFooter className="flex justify-center py-4 bg-slate-50 flex-col gap-2">
                    <p className="text-sm text-default-500 text-center">
                        Contact the master administrator to receive school account credentials.
                    </p>
                    <p className="text-tiny text-default-400 text-center">
                        Self-registration is disabled for this deployment.
                    </p>
                </CardFooter>
            </Card>

            <p className="mt-8 text-center text-slate-400 text-xs z-10 font-medium">
                {t('auth.copyright', { year: new Date().getFullYear() })}
            </p>
        </div>
    );
};
