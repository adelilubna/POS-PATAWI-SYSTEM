export async function withTransactionRetry(work) {
  for (let attempt = 0; ; attempt++) {
    try { return await work(); }
    catch (error) {
      if (attempt >= 2 || !["P2034", "P2002"].includes(error?.code)) throw error;
    }
  }
}
