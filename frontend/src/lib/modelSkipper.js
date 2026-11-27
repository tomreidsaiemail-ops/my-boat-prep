// modelskipper@myboatprep.com keeps the master Model Vessel: Welcome and the Model Vessel tutorials don't apply to it.
export const MODEL_SKIPPER = "modelskipper@myboatprep.com";
export const isModelSkipper = (user) => (user?.email || "").trim().toLowerCase() === MODEL_SKIPPER;
export const NOT_FOR_MODEL_SKIPPER = `Not available to ${MODEL_SKIPPER}`;
