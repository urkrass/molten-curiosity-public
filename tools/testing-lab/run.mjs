import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { spawn } from 'node:child_process';

const rootDir = process.cwd();
const recipesPath = path.join(rootDir, 'tools', 'testing-lab', 'recipes.json');
const recipes = JSON.parse(fs.readFileSync(recipesPath, 'utf8'));

const args = process.argv.slice(2);
const recipeId = args.find((arg) => !arg.startsWith('--')) || null;
const flags = new Set(args.filter((arg) => arg.startsWith('--')));

const wantsList = flags.has('--list');
const wantsDryRun = flags.has('--dry-run');
const wantsJson = flags.has('--json');

const recipeEntries = Object.entries(recipes);

const print = (message = '') => {
    process.stdout.write(`${message}\n`);
};

const fail = (message, code = 1) => {
    process.stderr.write(`${message}\n`);
    process.exit(code);
};

const buildSummary = (entry) => ({
    id: entry[0],
    title: entry[1].title,
    description: entry[1].description,
    tags: entry[1].tags || [],
    commandCount: entry[1].commands?.length || 0,
    manualCheckCount: entry[1].manualChecks?.length || 0
});

const listRecipes = () => {
    const summaries = recipeEntries.map(buildSummary);

    if (wantsJson) {
        print(JSON.stringify({ recipes: summaries }, null, 2));
        return;
    }

    print('Testing Lab');
    print('');
    summaries.forEach((recipe) => {
        print(`${recipe.id}  ${recipe.title}`);
        print(`  ${recipe.description}`);
        print(`  tags: ${recipe.tags.join(', ') || 'none'}`);
        print(`  commands: ${recipe.commandCount}, manual checks: ${recipe.manualCheckCount}`);
        print('');
    });
};

const formatChecklist = (items = []) => items.map((item, index) => `${index + 1}. ${item}`);

const runCommand = (command) => new Promise((resolve) => {
    const isWindows = process.platform === 'win32';
    const child = isWindows
        ? spawn('cmd.exe', ['/d', '/s', '/c', command], {
            cwd: rootDir,
            stdio: 'inherit'
        })
        : spawn(command, {
            cwd: rootDir,
            shell: true,
            stdio: 'inherit'
        });

    child.on('exit', (code) => {
        resolve({
            command,
            ok: code === 0,
            exitCode: code ?? 1
        });
    });

    child.on('error', (error) => {
        resolve({
            command,
            ok: false,
            exitCode: 1,
            errorMessage: error.message
        });
    });
});

if (wantsList || !recipeId) {
    listRecipes();
    process.exit(0);
}

const recipe = recipes[recipeId];

if (!recipe) {
    fail(`Unknown recipe "${recipeId}". Run "npm run test:lab:list" to see available recipes.`);
}

if (wantsJson) {
    print(JSON.stringify({
        id: recipeId,
        title: recipe.title,
        description: recipe.description,
        tags: recipe.tags || [],
        commands: recipe.commands || [],
        manualChecks: recipe.manualChecks || []
    }, null, 2));
    process.exit(0);
}

print(`Testing Lab: ${recipe.title}`);
print(recipe.description);
print('');

if (recipe.tags?.length) {
    print(`Tags: ${recipe.tags.join(', ')}`);
    print('');
}

print('Automated commands');
(recipe.commands || []).forEach((command, index) => {
    print(`${index + 1}. ${command}`);
});
print('');

if (recipe.manualChecks?.length) {
    print('Manual checks');
    formatChecklist(recipe.manualChecks).forEach((line) => print(line));
    print('');
}

if (wantsDryRun) {
    print('Dry run only. No commands were executed.');
    process.exit(0);
}

const results = [];

for (const command of recipe.commands || []) {
    print(`> ${command}`);
    const result = await runCommand(command);
    results.push(result);

    if (!result.ok) {
        print('');
        print(`Stopped after failure: ${command}`);
        if (result.errorMessage) {
            print(result.errorMessage);
        }
        process.exit(result.exitCode || 1);
    }
}

print('');
print(`Recipe "${recipeId}" completed successfully.`);
