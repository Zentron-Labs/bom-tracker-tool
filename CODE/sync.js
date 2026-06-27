// Sync Module - Firebase Realtime Database
// Realtime Database works offline automatically with local cache.

function getDb() {
  return firebase.database();
}

async function pushPartUpdate(part, bomHash) {
  const db = getDb();
  if (!db || !isLoggedIn()) return;

  const docId = `${bomHash}__${part.partNumber}__${(part.subAssembly || 'general').replace(/\//g, '_')}`;

  try {
    await db.ref('parts/' + docId).set({
      bomHash: bomHash,
      partNumber: part.partNumber,
      description: part.description || '',
      quantity: part.quantity,
      assembledQuantity: part.assembledQuantity || 0,
      status: part.status || 'Pending',
      fullAssembly: part.fullAssembly || '',
      subAssembly: part.subAssembly || '',
      miniSubAssembly: part.miniSubAssembly || '',
      lastUpdatedBy: getCurrentUserDisplayName(),
      lastUpdatedById: getCurrentUserId(),
      lastUpdatedAt: Date.now()
    });
  } catch (e) {
    console.warn('RTDB push failed (offline?):', e.message);
  }
}

async function pushProgressLog(bomHash, partNumber, subAssembly, oldStatus, newStatus, oldQty, newQty) {
  const db = getDb();
  if (!db || !isLoggedIn()) return;

  try {
    await db.ref('progress_logs').push({
      bomHash: bomHash,
      partNumber: partNumber,
      subAssembly: subAssembly || '',
      userId: getCurrentUserId(),
      userName: getCurrentUserDisplayName(),
      oldStatus: oldStatus || '',
      newStatus: newStatus || '',
      oldQuantity: oldQty || 0,
      newQuantity: newQty || 0,
      createdAt: Date.now()
    });
  } catch (e) {
    console.warn('RTDB log push failed (offline?):', e.message);
  }
}

async function pushBomUpload(bomData, bomHierarchy, fileName) {
  const db = getDb();
  if (!db || !isLoggedIn()) return null;

  const hash = generateFileHash(bomData);

  try {
    await db.ref('boms/' + hash).set({
      name: fileName,
      hash: hash,
      uploadedBy: getCurrentUserId(),
      uploadedByName: getCurrentUserDisplayName(),
      totalParts: bomData.length,
      createdAt: Date.now()
    });

    const updates = {};
    bomData.forEach(part => {
      const docId = `${hash}__${part.partNumber}__${(part.subAssembly || 'general').replace(/\//g, '_')}`;
      updates['parts/' + docId] = {
        bomHash: hash,
        partNumber: part.partNumber,
        description: part.description || '',
        quantity: part.quantity,
        assembledQuantity: part.assembledQuantity || 0,
        status: part.status || 'Pending',
        fullAssembly: part.fullAssembly || '',
        subAssembly: part.subAssembly || '',
        miniSubAssembly: part.miniSubAssembly || '',
        lastUpdatedBy: part.assembledQuantity > 0 ? getCurrentUserDisplayName() : '',
        lastUpdatedAt: part.assembledQuantity > 0 ? Date.now() : 0
      };
    });

    await db.ref().update(updates);
    return hash;
  } catch (e) {
    console.warn('RTDB BOM upload failed (offline?):', e.message);
    return null;
  }
}

async function pullRemoteBoms() {
  const db = getDb();
  if (!db || !isLoggedIn()) return [];

  try {
    const snapshot = await db.ref('boms').orderByChild('createdAt').once('value');
    const boms = [];
    snapshot.forEach(child => {
      boms.push({ id: child.key, ...child.val() });
    });
    return boms.reverse();
  } catch (e) {
    console.warn('Failed to pull BOMs:', e.message);
    return [];
  }
}

async function pullRemoteParts(bomHash) {
  const db = getDb();
  if (!db || !isLoggedIn()) return [];

  try {
    const snapshot = await db.ref('parts').orderByChild('bomHash').equalTo(bomHash).once('value');
    const parts = [];
    snapshot.forEach(child => {
      parts.push(child.val());
    });
    return parts;
  } catch (e) {
    console.warn('Failed to pull parts:', e.message);
    return [];
  }
}

function subscribeToBomUpdates(bomHash, callback) {
  const db = getDb();
  if (!db || !isLoggedIn()) return null;

  const ref = db.ref('parts').orderByChild('bomHash').equalTo(bomHash);
  ref.on('value', (snapshot) => {
    const parts = [];
    snapshot.forEach(child => {
      parts.push(child.val());
    });
    callback(parts);
  });

  return ref;
}

function unsubscribeFromBomUpdates(ref) {
  if (ref) ref.off();
}

function mergeRemoteParts(localParts, remoteParts) {
  const merged = [...localParts];
  const localMap = new Map();
  localParts.forEach(p => {
    localMap.set(`${p.partNumber}|${p.subAssembly || ''}`, p);
  });

  remoteParts.forEach(rp => {
    const key = `${rp.partNumber}|${rp.subAssembly || ''}`;
    const local = localMap.get(key);
    if (!local) {
      merged.push(convertRemoteToLocal(rp));
    } else if (rp.lastUpdatedAt && rp.lastUpdatedAt > (local.lastUpdatedAt || 0)) {
      local.assembledQuantity = rp.assembledQuantity || 0;
      local.status = rp.status || 'Pending';
      local.lastUpdatedBy = rp.lastUpdatedBy || '';
      local.lastUpdatedAt = rp.lastUpdatedAt;
    }
  });

  return merged;
}

function convertRemoteToLocal(rp) {
  return {
    id: Date.now() + Math.random(),
    partNumber: rp.partNumber,
    description: rp.description || '',
    quantity: rp.quantity || 1,
    assembledQuantity: rp.assembledQuantity || 0,
    status: rp.status || 'Pending',
    fullAssembly: rp.fullAssembly || 'Main Assembly',
    subAssembly: rp.subAssembly || 'General Parts',
    miniSubAssembly: rp.miniSubAssembly || '',
    lastUpdatedBy: rp.lastUpdatedBy || '',
    lastUpdatedAt: rp.lastUpdatedAt ? new Date(rp.lastUpdatedAt).toISOString() : null
  };
}
