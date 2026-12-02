const fs = require('fs');
const FILE = 'subscribers.json';

const load = () => { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } };

const save = (a) => fs.writeFileSync(FILE, JSON.stringify(a));

exports.list = () => load();
exports.add = (id) => { const a = load(); if (!a.includes(id)) { a.push(id); save(a); } };
exports.remove = (id) => save(load().filter((x) => x !== id));