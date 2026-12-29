const { contextBridge, ipcRenderer } = require('electron');
const call = (ch) => (...a) => ipcRenderer.invoke(ch, ...a);
const api = {};
['cfg:get','cfg:chooseDir','cfg:setDataDir','cfg:setKey','db:load','db:save','att:pick','att:addBuffer','att:remove','att:open',
 'file:importText','file:saveText','cfg:setAdmin','bak:list','bak:restore','db:wipe','pi:pick','pi:figure','open:path','tpl:save','mail:send','ppt:pick','img:pick','pdf:pick','pdf:list','pdf:remove','ai:call','ai:models','lpsn:fetch','pubmed:search',
 'share:write','share:read','share:remove','open:external','open:dataDir','dir:choose'].forEach(ch => {
  api[ch.replace(':','_')] = call(ch);
});
contextBridge.exposeInMainWorld('tm', api);
