import { dateNow } from "@/constant/time";

export default function createResponse(data: {}) {
  return {
    timeStamp: dateNow(),
    data: data,
  };
}
