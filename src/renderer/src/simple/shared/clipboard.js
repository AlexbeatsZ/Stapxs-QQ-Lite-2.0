// Reused from Akasha-WeChat; see docs/design/simple-workspace.md.
export async function copyMessageText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      // Try the browser's copy command if Clipboard API access was denied.
    }
  }

  // Tailnet HTTP has no Clipboard API. Select the text during the button click.
  const previousFocus = document.activeElement;
  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.tabIndex = -1;
  Object.assign(field.style, {position: 'fixed', top: '0', left: '0', opacity: '0'});
  document.body.append(field);
  try {
    field.focus({preventScroll: true});
    field.select();
    return document.execCommand('copy');
  } catch (_) {
    return false;
  } finally {
    field.remove();
    previousFocus?.focus({preventScroll: true});
  }
}
