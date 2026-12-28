// @ts-nocheck 用到 Node 的文件接口，工程里没有装它的类型
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { gunzipSync, gzipSync } from 'node:zlib';
import { expect, test } from 'vitest';
import { annotate, patch, VIDEO } from '../tools/get-find.mjs';

test('视频补丁合进切片：别的列一个字不动，再合一次还是一样', async () => {
  const d = mkdtempSync(`${tmpdir()}/find-`), into = `${d}/a`, from = `${d}/v`; mkdirSync(into); mkdirSync(from);
  const cols = Array.from({ length: 20 }, (_, i) => `旧${i}\n第二行`), fresh = ['1\n0', 'AAAAAAAAAAA', '216', '0\n'];
  writeFileSync(`${into}/7.z`, gzipSync(cols.join('\x02'))); writeFileSync(`${into}/8.z`, gzipSync('不在补丁里')); writeFileSync(`${from}/7.z`, gzipSync(fresh.join('\x02')));
  const read = (n: number) => gunzipSync(readFileSync(`${into}/${n}.z`)).toString();
  for (let i = 0; i < 2; i++) { expect(await patch(from, into)).toBe(1); expect(read(7).split('\x02')).toEqual([...cols.slice(0, VIDEO), ...fresh]); }
  expect(read(8)).toBe('不在补丁里'); expect(readdirSync(into).sort()).toEqual(['7.z', '8.z']);
});
test('备注补丁：只换说到的那几版，再合一次还是一样；对不上的报错', async () => {
  const d = mkdtempSync(`${tmpdir()}/notes-`), into = `${d}/a`; mkdirSync(into); const cols = Array.from({ length: 20 }, (_, i) => i === 10 ? '\n\n旧的' : `列${i}`);
  writeFileSync(`${into}/3.z`, gzipSync(cols.join('\x02'))); writeFileSync(`${into}/4.z`, gzipSync('不在补丁里')); writeFileSync(`${d}/notes.z`, gzipSync('3\t0\tGatefold sleeve\n3\t2\t旧的. Red vinyl'));
  for (let i = 0; i < 2; i++) { expect(await annotate(d, into)).toBe(1); expect(gunzipSync(readFileSync(`${into}/3.z`)).toString().split('\x02')).toEqual(cols.map((c, i) => i === 10 ? 'Gatefold sleeve\n\n旧的. Red vinyl' : c)); } expect(gunzipSync(readFileSync(`${into}/4.z`)).toString()).toBe('不在补丁里');
  writeFileSync(`${d}/notes.z`, gzipSync('3\t3\t多出来的')); await expect(annotate(d, into)).rejects.toThrow('不是同一期');
});
