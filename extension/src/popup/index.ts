interface StatusData {
  installId: string;
  backendUrl: string;
  remainingToday: number | null;
}

const remainingEl = document.getElementById('remaining') as HTMLSpanElement;
const backendInput = document.getElementById('backend-url') as HTMLInputElement;
const saveBtn = document.getElementById('save-url') as HTMLButtonElement;
const saveStatus = document.getElementById('save-status') as HTMLDivElement;

chrome.runtime.sendMessage({ type: 'GET_STATUS' }, (res: { ok: boolean; data?: StatusData }) => {
  if (res?.ok && res.data) {
    backendInput.value = res.data.backendUrl;
    remainingEl.textContent =
      res.data.remainingToday !== null ? String(res.data.remainingToday) : '20';
  }
});

saveBtn.addEventListener('click', () => {
  const backendUrl = backendInput.value.trim();
  chrome.runtime.sendMessage(
    { type: 'SET_BACKEND_URL', backendUrl },
    (res: { ok: boolean; data?: { backendUrl: string } }) => {
      if (res?.ok && res.data) {
        backendInput.value = res.data.backendUrl;
        saveStatus.textContent = 'Saved!';
        setTimeout(() => {
          saveStatus.textContent = '';
        }, 2000);
      }
    }
  );
});
