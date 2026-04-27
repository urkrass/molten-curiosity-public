export const isMissingWasteAreaCellColumnError = (error, payload = {}) => Boolean(
  payload?.waste_area_cell_id &&
  (
    error?.code === 'PGRST204' ||
    /waste_area_cell_id/i.test(error?.message || '')
  )
);

export const omitWasteAreaCellId = (payload = {}) => {
  const { waste_area_cell_id: _ignoredCellId, ...fallbackPayload } = payload;
  return fallbackPayload;
};
