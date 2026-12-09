import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const root = path.resolve(import.meta.dirname, '../..');
const mobile = path.join(root, 'study-mobile');
const source = fs.readFileSync(path.join(root, 'quiz-trainer/packages/shared/src/ds-problems.gen.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const module = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
const modules = [
  { id: 'warmup', range: 'W1–W7', title: 'C 基础热身', problems: module.DS_WARMUP_PROBLEMS },
  ...module.DS_MODULE_PROBLEMS,
];
fs.writeFileSync(path.join(mobile, 'src/ds-problems.json'), JSON.stringify(modules, null, 2));
const notesRoot = path.join(root, 'quiz-trainer/data/notes');
const notes = fs.readdirSync(notesRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).flatMap(group =>
  fs.readdirSync(path.join(notesRoot, group.name)).filter(file => file.endsWith('.md')).map(file => {
    const relative = `${group.name}/${file}`;
    const content = fs.readFileSync(path.join(notesRoot, relative), 'utf8');
    return {
      id: Buffer.from(relative).toString('base64url'),
      path: relative,
      group: group.name,
      title: file.replace(/\.md$/, '').replace(/^\[(课件|刷题|题目|总纲)\]-/, ''),
      content: content.replace(/^# [^\n]+\r?\n+/, '').replace(/```mermaid\r?\nflowchart LR/g, '```mermaid\nflowchart TB'),
      headings: content.split(/\r?\n/).filter(line => /^## /.test(line)).map(line => line.replace(/^## /, '')),
    };
  }),
);
fs.writeFileSync(path.join(mobile, 'src/notes.json'), JSON.stringify(notes));
console.log(`Generated ${modules.reduce((sum, item) => sum + item.problems.length, 0)} C problems and ${notes.length} notes.`);
