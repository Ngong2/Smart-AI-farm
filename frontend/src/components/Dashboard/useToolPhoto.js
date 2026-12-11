import { useCallback, useEffect, useRef, useState } from 'react';

export default function useToolPhoto() {
  const [photo, setPhoto] = useState(null);
  const preview = useRef('');

  useEffect(() => () => {
    if (preview.current) URL.revokeObjectURL(preview.current);
  }, []);

  const choosePhoto = useCallback((file) => {
    if (preview.current) URL.revokeObjectURL(preview.current);

    preview.current = file ? URL.createObjectURL(file) : '';
    setPhoto(file ? { file, url: preview.current } : null);
  }, []);

  return [photo, choosePhoto];
}
