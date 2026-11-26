import axios, { isAxiosError } from "axios";
import useSWR, { SWRConfiguration } from "swr";
import { z } from "zod";

const browser = axios.create({ baseURL: "/api" });

export function useApi<T extends z.ZodType>(path: string, schema: T, options: SWRConfiguration = {}) {
  return useSWR(
    path,
    async (url: string): Promise<z.infer<T>> => {
      try {
        const response = await browser.get(url);
        return schema.parse(response.data);
      } catch (error) {
        if (isAxiosError(error) && error.response?.status === 401) window.location.assign("/logout");
        throw error;
      }
    },
    options,
  );
}
