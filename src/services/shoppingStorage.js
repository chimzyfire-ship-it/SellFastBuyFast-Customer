// Serialize reads behind outstanding writes, including a rapid sign-out/sign-in.
export function createShoppingStorage(storage) {
  let pending = Promise.resolve();
  const key = owner => 'shopping:v1:' + owner;
  return {
    async load(owner) {
      await pending;
      const raw = await storage.getItem(key(owner));
      if (raw === null) return null;
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.cart) || !Array.isArray(data.savedProducts) || !Array.isArray(data.addresses)) {
        throw new Error('Saved shopping could not be read.');
      }
      return data;
    },
    save(owner, data) {
      const write = pending.then(() => storage.setItem(key(owner), JSON.stringify(data)));
      pending = write.catch(() => {});
      return write;
    },
  };
}
