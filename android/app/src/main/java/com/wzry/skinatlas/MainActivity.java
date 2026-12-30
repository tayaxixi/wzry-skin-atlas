package com.wzry.skinatlas;

import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                final WebView webView = (bridge != null) ? bridge.getWebView() : null;
                if (webView == null) {
                    finish();
                    return;
                }
                final Runnable doFallback = new Runnable() {
                    @Override
                    public void run() {
                        if (webView.canGoBack()) webView.goBack();
                        else finish();
                    }
                };
                final boolean[] replied = {false};
                final Runnable timeoutFallback = new Runnable() {
                    @Override
                    public void run() {
                        if (replied[0]) return;
                        replied[0] = true;
                        doFallback.run();
                    }
                };
                webView.postDelayed(timeoutFallback, 600);
                webView.evaluateJavascript(
                    "(function(){try{return typeof window.wzryAndroidBack==='function'?(window.wzryAndroidBack()||''):'';}catch(e){return '';}})()",
                    new ValueCallback<String>() {
                        @Override
                        public void onReceiveValue(String value) {
                            replied[0] = true;
                            webView.removeCallbacks(timeoutFallback);
                            String v = (value == null) ? "" : value.replace("\"", "");
                            if ("exit".equals(v)) finish();
                            else if (!"handled".equals(v)) doFallback.run();
                        }
                    }
                );
            }
        });
    }
}
