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

  // deps передаёт страница, поэтому линтер не может проверить их статически
  /* eslint-disable react-hooks/exhaustive-deps, react-hooks/use-memo */
  const reload = useCallback(async () => {
    setState((prev) => ({ ...prev, loading: true }));
    const result = await loader();
    setState({
      data: result.ok ? result.data : null,
      errors: result.ok ? {} : result.errors,
      loading: false,
    });
  }, deps);
  /* eslint-enable react-hooks/exhaustive-deps, react-hooks/use-memo */

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
