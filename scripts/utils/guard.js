import 'dotenv/config';

/**
 * Checks if the current environment allows destructive operations.
 * Throws an error if running in production without explicit confirmation.
 * 
 * @param {string} operationName - Name of the operation being attempted
 */
export function checkSafeMode(operationName) {
    const env = (process.env.VITE_APP_ENV || process.env.NODE_ENV || 'development').toLowerCase();

    // Normalize aliases
    const isProduction = ['production', 'prod'].includes(env);

    // Check for override flag
    const hasForceFlag = process.argv.includes('--force-prod');

    console.log(`🛡️  Safety Guard: Checking '${operationName}' in [${env.toUpperCase()}]...`);

    if (isProduction) {
        if (!hasForceFlag) {
            console.error('\n❌ BLOCKING DESTRUCTIVE ACTION IN PRODUCTION ❌');
            console.error(`   Operation: ${operationName}`);
            console.error('   You are attempting to modify a PRODUCTION environment.');
            console.error('   To proceed, you must append the flag: --force-prod');
            console.error('\n   Example: npm run bootstrap -- --force-prod\n');
            process.exit(1);
        } else {
            console.warn('⚠️  PRODUCTION OVERRIDE DETECTED. PROCEEDING WITH CAUTION. ⚠️');
            // Wait 3 seconds to give the user a chance to panic-cancel
            // Note: In a real script we might add a delay here, but keep it simple for now.
        }
    } else {
        // Dev/Local/Test - Allow
        console.log('✅ Safe environment detected. Proceeding.');
    }
}
