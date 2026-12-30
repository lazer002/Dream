// Fees the server adds to an order, in one place so what the clients display is what is charged.

/** Cash-on-delivery handling fee in rupees (COD_FEE in the environment; 0 = free). */
export const codFeeAmount = () => Math.max(0, Number(process.env.COD_FEE || 0)) || 0;
