// Terms of use gate: covers the page until the visitor has accepted the terms on this computer.
// The answers are recorded as responses of the Google Form. The form's replies can't be read from another site, so
// only a failure to connect is detected. If the form's questions change, update FIELDS; its text does not update TERMS.
(function () {
  'use strict';
  const KEY = 'ah_terms_accepted_v1';
  const FORM = 'https://docs.google.com/forms/d/e/1FAIpQLSeRyyEUyyCX8AFMOhXiwJPkWidiro0JN8vojBhP5nMhkpqPmw/formResponse';
  const FIELDS = [
    ['Name', 'entry.1388065469', 'text', 'name'],
    ['Company', 'entry.151800075', 'text', 'organization'],
    ['Position', 'entry.1433445753', 'text', 'organization-title'],
    ['Email', 'entry.43246232', 'email', 'email']
  ];
  const AGREEMENT = 'entry.268531732';
  const AGREE_TEXT = 'I have read and accept these terms';
  const TERMS = [
    ['For testing only.', "Features and results may be incomplete or wrong. Don't rely on them for real projects, design decisions, compliance or cost estimates."],
    ['No responsibility.', 'It is provided as is, without any warranty. Trimble isn\'t responsible for any damages or losses from using it, including use on projects or reliance on incorrect values.'],
    ['No promises.', "What you see may or may not ever be offered by Trimble. Don't make purchasing decisions based on it."],
    ['Feedback.', 'We may ask for your feedback by live call, survey or email, and Trimble may use it freely to improve its products.'],
    ['Your information.', 'Your name, company, position and email are sent to the Trimble team running this test, and used only to manage it and contact you.']
  ];

  const accepted = () => { try { return localStorage.getItem(KEY) !== null; } catch (e) { return false; } };

  if (accepted()) return;

  // keep the page's own keyboard shortcuts from working behind the gate
  let locked = true;
  ['keydown', 'keyup', 'keypress'].forEach(type => window.addEventListener(type, e => { if (locked) e.stopImmediatePropagation(); }, true));

  const style = document.createElement('style');
  style.textContent = '#ah-gate{position:fixed;inset:0;z-index:2147483647;background:#eef0f3;overflow:auto;padding:24px;box-sizing:border-box;font:14px/1.45 system-ui,sans-serif;color:#222;text-align:left}' +
    '#ah-gate form{max-width:640px;margin:0 auto;background:#fff;border-radius:8px;padding:24px 28px;box-shadow:0 2px 12px rgba(0,0,0,.12)}' +
    '#ah-gate h1{font-size:20px;margin:0 0 8px}#ah-gate li{margin-bottom:6px}#ah-gate label{display:block;margin-top:10px;font-weight:600}' +
    '#ah-gate input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:8px;font:inherit;border:1px solid #bbb;border-radius:4px}' +
    '#ah-gate label.agree{font-weight:400}#ah-gate button{margin-top:16px;padding:10px 20px;font:inherit;font-weight:600;border:0;border-radius:4px;background:#0063a3;color:#fff;cursor:pointer}' +
    '#ah-gate button:disabled{opacity:.6;cursor:default}#ah-gate .msg{margin:10px 0 0;color:#b00020}' +
    'body>:not(#ah-gate){visibility:hidden!important}';
  document.documentElement.appendChild(style);

  const el = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

  const show = () => {
    const inputs = FIELDS.map(([label, name, type, auto]) =>
      [label, el('input', { name, type, autocomplete: auto, required: true, maxLength: 200, pattern: type === 'text' ? '.*\\S.*' : '[^@\\s]+@[^@\\s]+\\.[^@\\s]+' })]);
    const agree = el('input', { type: 'checkbox', required: true });
    const button = el('button', { type: 'submit', textContent: 'Accept and continue' });
    const msg = el('p', { className: 'msg' });
    msg.setAttribute('role', 'alert');
    const form = el('form', {},
      el('h1', { textContent: 'Before you try Architectural Hub' }),
      el('p', { textContent: "Architectural Hub is an early product concept (a mock-up) shared to collect feedback. It isn't a released product." }),
      el('p', { textContent: 'By accepting, you agree that:' }),
      el('ol', {}, ...TERMS.map(([head, text]) => el('li', {}, el('strong', { textContent: head }), ' ' + text))),
      ...inputs.map(([label, input]) => el('label', {}, label, input)),
      el('label', { className: 'agree' }, agree, ' ' + AGREE_TEXT),
      button, msg);
    const gate = el('div', { id: 'ah-gate' }, form);
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');

    form.addEventListener('submit', async e => {
      e.preventDefault();
      button.disabled = true;
      msg.textContent = '';
      const body = new URLSearchParams();
      inputs.forEach(([, input]) => body.append(input.name, input.value.trim()));
      body.append(AGREEMENT, AGREE_TEXT);
      try {
        await fetch(FORM, { method: 'POST', mode: 'no-cors', body });
      } catch (err) {
        button.disabled = false;
        msg.textContent = 'Could not send your details. Check your internet connection and try again.';
        return;
      }
      try { localStorage.setItem(KEY, new Date().toISOString()); } catch (err) { /* asked again next time */ }
      // kept on this computer only, to pre-fill later surveys
      try { localStorage.setItem('ah_tester_email', inputs.find(([label]) => label === 'Email')[1].value.trim()); } catch (err) { /* surveys will ask */ }
      locked = false;
      gate.remove();
      style.remove();
      window.dispatchEvent(new Event('resize'));
    });
    document.body.appendChild(gate);
  };

  if (document.body) show();
  else document.addEventListener('DOMContentLoaded', show);
})();
