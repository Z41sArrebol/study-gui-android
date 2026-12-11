import { registerPlugin } from '@capacitor/core';

type ExportFileResult = { ok: boolean; message: string };
type ExportFileBridge = {
  save(options: { filename: string; content: string; mimeType: string }): Promise<ExportFileResult>;
};

const ExportFile = registerPlugin<ExportFileBridge>('ExportFile');

function isNative() {
  return Boolean((window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.());
}

/** 统一导出文本文件：浏览器走 Blob 下载，Android 原生写入 Downloads。 */
export async function exportTextFile(filename: string, content: string, mimeType: string): Promise<ExportFileResult> {
  if (isNative()) {
    try {
      return await ExportFile.save({ filename, content, mimeType });
    } catch (error) {
      return { ok: false, message: `导出失败：${error instanceof Error ? error.message : '未知错误'}` };
    }
  }
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return { ok: true, message: '已发起下载' };
}

export async function exportJsonFile(filename: string, value: unknown): Promise<ExportFileResult> {
  return exportTextFile(filename, JSON.stringify(value, null, 2), 'application/json');
}
