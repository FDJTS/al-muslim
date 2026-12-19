import test from 'node:test';
import assert from 'node:assert/strict';

const { checkBuildPaths } = require('../../before-pack.cjs') as {
  checkBuildPaths: (paths: string[]) => void;
};

test('desktop packaging rejects brace patterns in workspace, output or temporary paths', () => {
  const paths = ['C:/work/Al Muslim', '/tmp/build', '/home/builder/المسلم'];
  assert.doesNotThrow(() => checkBuildPaths(paths));
  for (const i of paths.keys()) {
    assert.throws(() => checkBuildPaths(paths.with(i, paths[i] + '/{old,new}')), /without braces/);
  }
});
