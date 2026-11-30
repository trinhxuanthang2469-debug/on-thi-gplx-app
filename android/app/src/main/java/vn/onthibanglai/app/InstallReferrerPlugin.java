package vn.onthibanglai.app;

import com.android.installreferrer.api.InstallReferrerClient;
import com.android.installreferrer.api.InstallReferrerStateListener;
import com.android.installreferrer.api.ReferrerDetails;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.concurrent.atomic.AtomicBoolean;

/** Đọc chuỗi referrer của lượt cài từ CH Play, để app nhận mã lớp trong link riêng của thầy (…&referrer=lop%3DABC123). */
@CapacitorPlugin(name = "InstallReferrer")
public class InstallReferrerPlugin extends Plugin {
    @PluginMethod
    public void get(final PluginCall call) {
        final AtomicBoolean done = new AtomicBoolean(false);
        final InstallReferrerClient client = InstallReferrerClient.newBuilder(getContext()).build();
        try {
            client.startConnection(new InstallReferrerStateListener() {
                @Override
                public void onInstallReferrerSetupFinished(int code) {
                    if (done.getAndSet(true)) return;
                    JSObject r = new JSObject();
                    r.put("referrer", "");
                    if (code == InstallReferrerClient.InstallReferrerResponse.OK) {
                        try {
                            ReferrerDetails d = client.getInstallReferrer();
                            r.put("referrer", d.getInstallReferrer() == null ? "" : d.getInstallReferrer());
                        } catch (Exception ignored) { }
                    }
                    try { client.endConnection(); } catch (Exception ignored) { }
                    call.resolve(r);
                }

                @Override
                public void onInstallReferrerServiceDisconnected() {
                    if (done.getAndSet(true)) return;
                    JSObject r = new JSObject();
                    r.put("referrer", "");
                    call.resolve(r);
                }
            });
        } catch (Exception e) {
            if (done.getAndSet(true)) return;
            JSObject r = new JSObject();
            r.put("referrer", "");
            call.resolve(r);
        }
    }
}
