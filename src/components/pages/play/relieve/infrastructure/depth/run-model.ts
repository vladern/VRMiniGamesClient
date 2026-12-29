import type { DepthModel } from './depth-worker.types';

/** Runs the model on the frame that was prepared last and gives back its depth, as the model leaves it. */
export const runModel = async ({ session, input, output }: DepthModel): Promise<Float32Array> => {
  await session.run({ [session.inputNames[0]]: input }, { [session.outputNames[0]]: output.tensor });
  return output.read();
};
