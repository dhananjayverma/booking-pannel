import React, { useEffect } from 'react';
import { View, StyleSheet, ActivityIndicator } from 'react-native';
import { WebView } from 'react-native-webview';

const CHECKOUT_HTML = (key, orderId, amount, userName) => `
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
</head>
<body style="margin:0;padding:20px;font-family:sans-serif;">
  <p style="color:#64748b;">Opening Razorpay...</p>
  <script>
    (function() {
      var options = {
        key: "${(key || '').replace(/"/g, '\\"')}",
        amount: ${amount || 0},
        order_id: "${(orderId || '').replace(/"/g, '\\"')}",
        name: "Health Booking",
        prefill: { name: "${(userName || 'Customer').replace(/"/g, '\\"')}" },
        handler: function (response) {
          window.ReactNativeWebView.postMessage(JSON.stringify({
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature
          }));
        },
        modal: { ondismiss: function() { window.ReactNativeWebView.postMessage(JSON.stringify({ cancelled: true })); } }
      };
      var rzp = new Razorpay(options);
      rzp.open();
    })();
  </script>
</body>
</html>
`;

export default function RazorpayCheckout({ keyId, orderId, amount, userName, onSuccess, onCancel }) {
  const html = CHECKOUT_HTML(keyId, orderId, amount, userName);

  const handleMessage = (event) => {
    try {
      const data = JSON.parse(event.nativeEvent.data);
      if (data.cancelled) {
        onCancel?.();
      } else if (data.razorpay_payment_id && data.razorpay_order_id && data.razorpay_signature) {
        onSuccess?.({
          razorpay_payment_id: data.razorpay_payment_id,
          razorpay_order_id: data.razorpay_order_id,
          razorpay_signature: data.razorpay_signature,
        });
      }
    } catch (e) {}
  };

  return (
    <View style={styles.container}>
      <WebView
        source={{ html }}
        onMessage={handleMessage}
        style={styles.webview}
        scrollEnabled={false}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minHeight: 200 },
  webview: { flex: 1, backgroundColor: 'transparent' },
});
