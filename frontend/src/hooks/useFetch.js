import { useCallback, useEffect, useState } from "react";

/**
 * Загрузка данных на странице.
 * loader — функция, которая возвращает request(...)
 * deps — когда загружать заново (например, [searchParams.toString()])
 *
 * const { data, loading, errors, reload } = useFetch(() => getHome(), []);
 */
export function useFetch(loader, deps = []) {
  const [state, setState] = useState({ data: null, errors: {}, loading: true });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const reload = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    const result = await loader();
    setState({
      data: result.ok ? result.data : null,
      errors: result.ok ? {} : result.errors,
      loading: false,
    });
  }, deps);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
