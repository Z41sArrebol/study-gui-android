package cn.z41sarrebol.studydesk;

import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

@CapacitorPlugin(name = "ExportFile")
public class ExportFilePlugin extends Plugin {
    @PluginMethod
    public void save(PluginCall call) {
        String filename = call.getString("filename");
        String content = call.getString("content");
        String mimeType = call.getString("mimeType", "text/plain");
        if (filename == null || filename.isEmpty() || content == null) {
            call.reject("缺少文件名或内容");
            return;
        }
        // 防止路径穿越，仅保留文件名部分。
        String safeName = new File(filename).getName();
        try {
            String location = Build.VERSION.SDK_INT >= 29
                ? saveToDownloads(safeName, content, mimeType)
                : saveToAppDir(safeName, content);
            JSObject result = new JSObject();
            result.put("ok", true);
            result.put("message", "已保存到 " + location);
            call.resolve(result);
        } catch (IOException error) {
            call.reject("导出失败：" + error.getMessage(), error);
        }
    }

    /** API 29+ 写入系统公共 Downloads/StudyDesk，文件名冲突自动追加序号。 */
    private String saveToDownloads(String filename, String content, String mimeType) throws IOException {
        if (Build.VERSION.SDK_INT < 29) {
            throw new IOException("公共下载目录仅支持 Android 10 及以上");
        }
        String target = filename;
        int index = 1;
        Uri uri = null;
        while (true) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, target);
            values.put(MediaStore.Downloads.MIME_TYPE, mimeType);
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/StudyDesk");
            values.put(MediaStore.Downloads.IS_PENDING, 1);
            uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri != null) break;
            // 个别 ROM 对重名插入返回 null，追加序号重试。
            target = withSuffix(filename, index++);
            if (index > 100) throw new IOException("无法创建导出文件");
        }
        try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri)) {
            if (stream == null) throw new IOException("无法打开导出位置");
            stream.write(content.getBytes("UTF-8"));
        } catch (IOException error) {
            // 写入或关闭失败都清理未发布文件。
            getContext().getContentResolver().delete(uri, null, null);
            throw error;
        }
        // 流成功关闭后才发布，避免 close() 写回失败却清掉 IS_PENDING。
        ContentValues values = new ContentValues();
        values.put(MediaStore.Downloads.IS_PENDING, 0);
        if (getContext().getContentResolver().update(uri, values, null, null) <= 0) {
            getContext().getContentResolver().delete(uri, null, null);
            throw new IOException("无法发布导出文件");
        }
        String displayName = target;
        try (Cursor cursor = getContext().getContentResolver().query(
                uri, new String[]{MediaStore.Downloads.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                displayName = cursor.getString(0);
            }
        }
        return "下载/StudyDesk/" + displayName;
    }

    /** API 24–28 写入应用专属外部下载目录。 */
    private String saveToAppDir(String filename, String content) throws IOException {
        File dir = getContext().getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
        if (dir == null) throw new IOException("外部存储不可用");
        if (!dir.exists() && !dir.mkdirs()) throw new IOException("无法创建导出目录");
        if (!dir.isDirectory()) throw new IOException("导出目录不可用");
        File target = new File(dir, filename);
        int index = 1;
        while (target.exists()) {
            target = new File(dir, withSuffix(filename, index++));
        }
        try (OutputStream stream = new FileOutputStream(target)) {
            stream.write(content.getBytes("UTF-8"));
        } catch (IOException error) {
            if (target.exists() && !target.delete()) {
                // 残余文件清理失败不影响错误返回。
            }
            throw error;
        }
        return target.getAbsolutePath();
    }

    private String withSuffix(String filename, int index) {
        int dot = filename.lastIndexOf('.');
        return dot > 0
            ? filename.substring(0, dot) + "-" + index + filename.substring(dot)
            : filename + "-" + index;
    }

}
