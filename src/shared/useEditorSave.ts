import { useMutation, type Send } from './api';
import { useUnsaved } from './Content';

// Navigation and draft cleanup belong to the form that submitted the request.
export function useEditorSave(dirty: boolean, discard?: () => void) {
  const markSaved = useUnsaved(dirty, discard);
  const { busy, error, run, send } = useMutation();

  function save<T>(form: HTMLFormElement, request: (send: Send) => Promise<T>, onSaved: (result: T) => void) {
    if (busy) return;
    void run(async () => {
      const result = await request(send);
      if (!form.isConnected) return;
      markSaved();
      onSaved(result);
    });
  }

  return { busy, error, save };
}
