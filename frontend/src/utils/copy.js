// Copies the text of an input or textarea. Returns the message to show.
export async function copyFrom(element) {
  try {
    await navigator.clipboard.writeText(element.value);
    return 'Copied.';
  } catch {
    // Some browsers only allow copying by hand, so the text is selected.
    element.select();
    return 'Press Ctrl+C to copy the selected text.';
  }
}
