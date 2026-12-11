package cn.z41sarrebol.studydesk;

import android.os.Bundle;
import android.view.View;
import android.webkit.WebView;
import android.webkit.JavascriptInterface;

import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    public static class SystemBarBridge {
        private final MainActivity activity;
        SystemBarBridge(MainActivity activity) {
            this.activity = activity;
        }
        @JavascriptInterface
        public void setDarkIcons(boolean darkIcons) {
            activity.runOnUiThread(() -> activity.applyStatusBarStyle(darkIcons));
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        registerPlugin(ExportFilePlugin.class);
        WebView webView = getBridge().getWebView();
        webView.addJavascriptInterface(new SystemBarBridge(this), "StudySystemBar");
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        applyStatusBarStyle(true);
        float density = getResources().getDisplayMetrics().density;
        ViewCompat.setOnApplyWindowInsetsListener(webView, (view, insets) -> {
            Insets bars = insets.getInsets(WindowInsetsCompat.Type.systemBars());
            int top = Math.round(bars.top / density);
            int bottom = Math.round(bars.bottom / density);
            webView.evaluateJavascript(
                "document.documentElement.style.setProperty('--native-inset-top','" + top + "px');"
                    + "document.documentElement.style.setProperty('--native-inset-bottom','" + bottom + "px');",
                null
            );
            return insets;
        });
        ViewCompat.requestApplyInsets(webView);
    }

    private void applyStatusBarStyle(boolean darkIcons) {
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        if (controller != null) {
            controller.setAppearanceLightStatusBars(darkIcons);
            controller.setAppearanceLightNavigationBars(darkIcons);
        }
    }

}
