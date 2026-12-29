import type { Pose } from '../../../domain/company/company.types';

export const poseOf = ({ position: { x, y, z }, orientation }: XRRigidTransform): Pose => ({ at: { x, y, z }, turn: [orientation.x, orientation.y, orientation.z, orientation.w] });
