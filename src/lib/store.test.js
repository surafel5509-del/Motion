import { describe, it, expect } from 'vitest';
import { createSeedFiles, createFile, createFolder, duplicateNode, emptyRecycleBin, findNode, moveToRecycle, restoreNode, renameNode } from './store.js';

describe('local simulated file system', () => {
  it('seeds familiar local folders and a welcome document', () => {
    const files = createSeedFiles();
    expect(findNode(files, 'documents').name).toBe('Documents');
    expect(findNode(files, 'welcome').content).toContain('does not run .exe files');
    expect(files.filter((item) => item.parentId === 'pictures' && item.type === 'image')).toHaveLength(3);
  });

  it('creates unique folders and text files and rejects duplicate names', () => {
    const files = createSeedFiles();
    const folder = createFolder(files, 'documents', 'Projects');
    expect(folder.error).toBeUndefined();
    expect(folder.item.type).toBe('folder');
    const duplicate = createFolder(folder.files, 'documents', 'projects');
    expect(duplicate.error).toMatch(/already exists/i);
    const file = createFile(folder.files, folder.item.id, 'Ideas.txt', 'A small idea');
    expect(file.item.content).toBe('A small idea');
    expect(file.item.parentId).toBe(folder.item.id);
  });

  it('renames, moves to Recycle Bin, restores and permanently empties nested items', () => {
    let files = createSeedFiles();
    const folder = createFolder(files, 'documents', 'Scratch');
    files = folder.files;
    const file = createFile(files, folder.item.id, 'todo.txt', 'one');
    files = file.files;
    const renamed = renameNode(files, file.item.id, 'tasks.txt');
    expect(renamed.item.name).toBe('tasks.txt');
    const trashed = moveToRecycle(renamed.files, folder.item.id);
    expect(findNode(trashed.files, folder.item.id).parentId).toBe('recycle');
    expect(findNode(trashed.files, file.item.id)).toBeTruthy();
    const restored = restoreNode(trashed.files, folder.item.id);
    expect(findNode(restored.files, folder.item.id).parentId).toBe('documents');
    const trashedAgain = moveToRecycle(restored.files, folder.item.id);
    const emptied = emptyRecycleBin(trashedAgain.files);
    expect(findNode(emptied, folder.item.id)).toBeUndefined();
    expect(findNode(emptied, file.item.id)).toBeUndefined();
  });

  it('copies folders and descendants with fresh IDs', () => {
    const files = createSeedFiles();
    const folder = createFolder(files, 'documents', 'Source');
    const file = createFile(folder.files, folder.item.id, 'data.txt', 'sample');
    const copied = duplicateNode(file.files, folder.item.id, 'downloads');
    const copyFolder = copied.files.find((item) => item.parentId === 'downloads' && item.name.startsWith('Source - Copy'));
    expect(copyFolder).toBeTruthy();
    expect(copied.files.find((item) => item.parentId === copyFolder.id)?.content).toBe('sample');
  });
});
