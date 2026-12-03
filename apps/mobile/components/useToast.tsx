import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

export function useToast() {
  const [message, setMessage] = useState<string>();

  useEffect(() => {
    if (!message) return;
    const timeout = setTimeout(() => setMessage(undefined), 2200);
    return () => clearTimeout(timeout);
  }, [message]);

  return {
    showToast: (nextMessage = 'Not implemented') => setMessage(nextMessage),
    toast: message ? (
      <View pointerEvents="none" className="absolute bottom-md self-center rounded-full bg-surface-inverse px-lg py-sm shadow-deep">
        <Text className="type-body-strong text-content-inverse">{message}</Text>
      </View>
    ) : null,
  };
}
