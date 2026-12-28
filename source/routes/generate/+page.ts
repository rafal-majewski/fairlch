import {building} from "$app/env";
import {core_} from "../../core/module.ts";
import type {PageLoad, PageLoadEvent} from "./$types.d.ts";
export const load: PageLoad = ({
	url,
}: PageLoadEvent): core_.params_.GeneratePageState => {
	if (building) {
		return core_.params_.parseGeneratePageState(new URLSearchParams());
	}
	const state = core_.params_.parseGeneratePageState(url.searchParams);
	if (url.searchParams.get(`auto`) === `1`) {
		return {...state, ...core_.standalone_.determineGenerateSampleCounts()};
	}
	return state;
};
