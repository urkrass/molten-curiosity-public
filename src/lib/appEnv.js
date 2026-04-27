const normalizeEnv = (value) => String(value || '').trim().toLowerCase();

const aliasMap = {
    prod: 'production',
    production: 'production',
    stage: 'staging',
    staging: 'staging',
    dev: 'development',
    development: 'development',
    test: 'test',
    testing: 'test',
    local: 'local'
};

const rawEnv = normalizeEnv(import.meta.env.VITE_APP_ENV || import.meta.env.MODE || 'development');
const envKey = aliasMap[rawEnv] || rawEnv || 'development';

const labelMap = {
    production: 'Production',
    staging: 'Staging',
    development: 'Development',
    test: 'Test',
    local: 'Local'
};

const label = labelMap[envKey] || envKey.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
const allowProdDestructive = normalizeEnv(import.meta.env.VITE_ALLOW_PROD_DESTRUCTIVE) === 'true';

export const appEnv = {
    key: envKey,
    label,
    isProduction: envKey === 'production',
    allowProdDestructive
};

export const isDestructiveAllowed = !appEnv.isProduction || appEnv.allowProdDestructive;
