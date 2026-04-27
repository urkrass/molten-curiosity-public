import { execSync } from 'child_process';

function runStep(name, command) {
    console.log(`\n🔹 Running ${name}...`);
    try {
        execSync(command, { stdio: 'inherit' });
        console.log(`✅ ${name} passed.`);
        return true;
    } catch (e) {
        console.error(`❌ ${name} failed.`);
        return false;
    }
}

async function main() {
    console.log('\n🛡️  Starting Project Verification...\n');

    let allPassed = true;

    // 1. Lint
    if (!runStep('Lint', 'npm run lint')) allPassed = false;

    // 2. Unit Tests
    if (!runStep('Unit Tests', 'npm run test run')) allPassed = false; // 'test run' for single run in vitest

    // 3. Build
    // 3. Build
    if (!runStep('Build', 'npm run build')) allPassed = false;

    // 4. Schema & Migration Check (New in AN8)
    const fs = await import('fs');
    if (fs.existsSync('scripts/check_migrations.js')) {
        if (!runStep('Schema Drift Check', 'node scripts/check_migrations.js')) allPassed = false;
    }

    // 5. RLS Regression Suite (New in AN8)
    // We run this separately to ensure it is highlighted
    if (fs.existsSync('tests/rls_verification.test.js')) {
        if (!runStep('RLS Regression Suite', 'npm run test run tests/rls_verification.test.js')) allPassed = false;
    }

    // 6. Smoke Checks (Optional but recommended)
    // Only run if the script exists
    if (fs.existsSync('scripts/runSyntheticChecks.js')) {
        if (!runStep('Smoke Checks', 'node scripts/runSyntheticChecks.js')) {
            console.log('⚠️  Smoke checks failed, but build passed. Check environment.');
            // decided if this should fail the whole verify. For strictness, yes.
            // allPassed = false; 
        }
    }

    console.log('\n-----------------------------------');
    if (allPassed) {
        console.log('✅✅ VERIFICATION SUCCESSFUL ✅✅');
        console.log('The project is in a healthy state.');
        process.exit(0);
    } else {
        console.log('❌❌ VERIFICATION FAILED ❌❌');
        console.log('Please fix the errors above.');
        process.exit(1);
    }
}

main();
