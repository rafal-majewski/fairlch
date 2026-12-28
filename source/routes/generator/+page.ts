import {building} from "$app/env";
import {core_} from "../../core/module.ts";
import type {PageLoad, PageLoadEvent} from "./$types.d.ts";
export const load: PageLoad = ({
	url,
}: PageLoadEvent): core_.params_.GeneratorPageState => {
	if (building) {
		return core_.params_.parseGeneratorPageState(new URLSearchParams());
	}
	return core_.params_.parseGeneratorPageState(url.searchParams);
};
