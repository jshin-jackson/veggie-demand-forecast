import client from "./client";

export const trainModel = (productId: number) =>
  client.post(`/forecast/train/${productId}`).then((r) => r.data);

export const trainAllModels = () =>
  client.post("/forecast/train-all").then((r) => r.data);

export const predictDemand = (productId: number, periods = 30) =>
  client.get(`/forecast/predict/${productId}`, { params: { periods } }).then((r) => r.data);

export const getForecastComponents = (productId: number) =>
  client.get(`/forecast/components/${productId}`).then((r) => r.data);

export const getTrainedModels = () =>
  client.get("/forecast/trained-models").then((r) => r.data);

export const getSalesHistory = (productId: number) =>
  client.get(`/forecast/history/${productId}`).then((r) => r.data);
