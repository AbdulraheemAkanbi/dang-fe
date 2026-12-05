import {
  spaceSchema,
  type ApiSpace,
  type CreateSpaceInput,
} from "./contracts/spaces.contract";
import { http } from "./core/http-client";

/** `/spaces`: community spaces. */
export const spacesService = {
  /** [Admin] Create a space. */
  createSpace(input: CreateSpaceInput): Promise<ApiSpace> {
    return http.post("/spaces", { body: input, schema: spaceSchema });
  },
};
