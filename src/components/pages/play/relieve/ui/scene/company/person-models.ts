import type { Object3D, SkinnedMesh } from 'three';
import { THREE } from '../three';
import type { HandModel, ModelLoader, PersonModel } from './person-looks.types';
import { moving, partOf, pictureOf } from './model-parts';

/** The models of the people and their hands, each one loaded once, when somebody first needs it. */
export class PersonModels {
  private readonly loader = new (THREE as unknown as { GLTFLoader: new () => ModelLoader }).GLTFLoader();
  private readonly asked = new Map<string, Promise<PersonModel | HandModel>>();

  get(url: string): Promise<PersonModel> {
    return this.once(url, (scene) => {
      const [head, body] = [partOf(scene, 'head'), partOf(scene, 'body')];
      return { head: moving(head.geometry), body: body.geometry, picture: pictureOf(head) };
    });
  }

  hand(url: string): Promise<HandModel> {
    return this.once(url, (scene) => {
      const hand = partOf(scene, 'hand');
      const { bones, boneInverses } = (hand as unknown as SkinnedMesh).skeleton;
      return { hand: hand.geometry, picture: pictureOf(hand), palm: bones[0], backs: bones.map(({ name }, i) => ({ name, back: boneInverses[i] })) };
    });
  }

  dispose(): void {
    for (const model of this.asked.values()) {
      model.then((parts) => ('hand' in parts ? [parts.hand, parts.picture] : [parts.head, parts.body, parts.picture]).forEach((part) => part.dispose())).catch(() => undefined);
    }
    this.asked.clear();
  }

  private once<Model extends PersonModel | HandModel>(url: string, read: (scene: Object3D) => Model): Promise<Model> {
    let model = this.asked.get(url) as Promise<Model> | undefined;
    if (!model) {
      model = this.loader.loadAsync(url).then(({ scene }) => read(scene));
      this.asked.set(url, model);
      // Somebody who comes later may have better luck.
      model.catch(() => this.asked.delete(url));
    }
    return model;
  }
}
