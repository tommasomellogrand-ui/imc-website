(() => {
  const selector = 'h1,h2,h3,h4,nav a,table td,table th,option,button,label,summary,.cover-place,.designer-name,.tags li,.branch-list p,.row a,.meta,.brand-entry,.shop-name,.shop-city';
  const skip = 'script,style,svg,code,time,input,textarea';
  const title = text => text.replace(/\p{L}[\p{L}\p{M}]*/gu, word => word[0].toLocaleUpperCase('it') + word.slice(1).toLocaleLowerCase('it'));
  function format(el) {
    if (el.closest(skip)) return;
    if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.value = el.textContent;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (el.tagName !== 'OPTION' && node.parentElement.closest('option')) continue;
      if (node.parentElement.closest(skip) || /https?:\/\/|@/.test(node.data)) continue;
      const next = title(node.data);
      if (next !== node.data) node.data = next;
    }
  }
  function visit(el) {
    if (el.matches(selector)) format(el);
    else el.querySelectorAll(selector).forEach(format);
  }
  document.title = title(document.title);
  visit(document.body);
  new MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) {
      if (node.nodeType === 1) visit(node);
      else if (node.parentElement?.closest(selector)) format(node.parentElement.closest(selector));
    }
  }).observe(document.body,{subtree:true,childList:true});
})();