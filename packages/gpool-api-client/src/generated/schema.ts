export interface paths {
    "/api/v1/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getMe"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["registerDevice"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/devices/{deviceId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["removeDevice"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/seasons": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listSeasons"];
        put?: never;
        post: operations["createSeason"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/seasons/{seasonId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getSeason"];
        put?: never;
        post?: never;
        delete: operations["deleteSeason"];
        options?: never;
        head?: never;
        patch: operations["updateSeason"];
        trace?: never;
    };
    "/api/v1/seasons/{seasonId}/read-teams": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["readTeams"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/seasons/{seasonId}/teams": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["addTeams"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/teams/{teamId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getTeam"];
        put?: never;
        post?: never;
        delete: operations["removeTeam"];
        options?: never;
        head?: never;
        patch: operations["updateTeam"];
        trace?: never;
    };
    "/api/v1/teams/{teamId}/read-players": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["readPlayers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/teams/{teamId}/players": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["addPlayers"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/players/{playerId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["removePlayer"];
        options?: never;
        head?: never;
        patch: operations["updatePlayer"];
        trace?: never;
    };
    "/api/v1/seasons/{seasonId}/read-matches": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["readMatches"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/seasons/{seasonId}/save-matches": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["saveMatches"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rounds/{roundId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getRound"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/matches/{matchId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getMatch"];
        put?: never;
        post?: never;
        delete: operations["removeMatch"];
        options?: never;
        head?: never;
        patch: operations["updateMatch"];
        trace?: never;
    };
    "/api/v1/matches/{matchId}/result": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["saveResult"];
        post?: never;
        delete: operations["removeResult"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/open-seasons": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listOpenSeasons"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPools"];
        put?: never;
        post: operations["createPool"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPool"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["updatePool"];
        trace?: never;
    };
    "/api/v1/pools/{poolId}/members": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPoolMembers"];
        put?: never;
        post: operations["letInPoolMember"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/changes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPoolChanges"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["replaceInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/rule-sets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listRuleSets"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/rules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPoolRules"];
        put: operations["savePoolRules"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/standings": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPoolStandings"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/rounds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPoolRounds"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/rounds/{roundId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPoolRound"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/matches/{matchId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPoolMatch"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/score-picks/{matchId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["saveScorePick"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/bracket-picks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getBracketPicks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/group-picks/{groupId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["saveGroupPick"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/winner-picks/{matchId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["saveWinnerPick"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/members/{memberId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["getPoolMember"];
        put?: never;
        post?: never;
        delete: operations["removePoolMember"];
        options?: never;
        head?: never;
        patch: operations["updatePoolMember"];
        trace?: never;
    };
    "/api/v1/invitations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listInvitations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/invitations/acceptances": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["acceptInvitation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["listPoolRequests"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/pools/{poolId}/requests/{requestId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["declinePoolRequest"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: never;
    responses: never;
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getMe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        email: string;
                        emailVerified: boolean;
                        keeper: boolean;
                        missingResults: number;
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    registerDevice: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    token: string;
                    platform: "android" | "ios";
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        platform: "android" | "ios";
                        createdAt: string;
                        updatedAt: string;
                    };
                };
            };
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        platform: "android" | "ios";
                        createdAt: string;
                        updatedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removeDevice: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                deviceId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listSeasons: {
        parameters: {
            query?: {
                sort?: "createdAt" | "-createdAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                            teamCount: number;
                            knownTeams: number;
                            matchCount: number;
                            missingResults: number;
                            createdAt: string;
                            updatedAt: string;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    createSeason: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    competitionId?: string;
                    competitionNames?: {
                        en: string;
                        es: string;
                    };
                    name: string;
                    format: {
                        teams: 16 | 24 | 32 | 48;
                        thirdPlace: boolean;
                    };
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        competition: {
                            id: string;
                            names: {
                                en: string;
                                es: string;
                            };
                        };
                        teamCount: number;
                        knownTeams: number;
                        matchCount: number;
                        missingResults: number;
                        createdAt: string;
                        updatedAt: string;
                        stages: {
                            id: string;
                            kind: "table" | "knockout";
                            groups: {
                                id: string;
                                name: string | null;
                                teamCount: number;
                            }[];
                            rounds: {
                                id: string;
                                kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                                position: number;
                                matchCount: number;
                                knownMatches: number;
                                missingResults: number;
                            }[];
                        }[];
                        teams: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                            playerCount: number;
                        }[];
                        matchesWithoutResult: {
                            id: string;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            resultMissing: boolean;
                        }[];
                        bracket: {
                            flaws: {
                                code: "matches_missing" | "number_missing" | "number_twice" | "origin_missing" | "origin_unknown" | "origin_twice" | "goes_nowhere";
                                roundId: string;
                                match: {
                                    id: string;
                                    roundId: string;
                                    number: number | null;
                                    kickOff: string;
                                    homeTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    awayTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    homeOrigin: string | null;
                                    awayOrigin: string | null;
                                    result: {
                                        afterNinetyMinutes: {
                                            home: number;
                                            away: number;
                                        };
                                        afterExtraTime: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        shootOut: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        bestPlayerId: string | null;
                                    } | null;
                                    resultMissing: boolean;
                                } | null;
                                origin: string | null;
                            }[];
                        } | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getSeason: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        competition: {
                            id: string;
                            names: {
                                en: string;
                                es: string;
                            };
                        };
                        teamCount: number;
                        knownTeams: number;
                        matchCount: number;
                        missingResults: number;
                        createdAt: string;
                        updatedAt: string;
                        stages: {
                            id: string;
                            kind: "table" | "knockout";
                            groups: {
                                id: string;
                                name: string | null;
                                teamCount: number;
                            }[];
                            rounds: {
                                id: string;
                                kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                                position: number;
                                matchCount: number;
                                knownMatches: number;
                                missingResults: number;
                            }[];
                        }[];
                        teams: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                            playerCount: number;
                        }[];
                        matchesWithoutResult: {
                            id: string;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            resultMissing: boolean;
                        }[];
                        bracket: {
                            flaws: {
                                code: "matches_missing" | "number_missing" | "number_twice" | "origin_missing" | "origin_unknown" | "origin_twice" | "goes_nowhere";
                                roundId: string;
                                match: {
                                    id: string;
                                    roundId: string;
                                    number: number | null;
                                    kickOff: string;
                                    homeTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    awayTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    homeOrigin: string | null;
                                    awayOrigin: string | null;
                                    result: {
                                        afterNinetyMinutes: {
                                            home: number;
                                            away: number;
                                        };
                                        afterExtraTime: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        shootOut: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        bestPlayerId: string | null;
                                    } | null;
                                    resultMissing: boolean;
                                } | null;
                                origin: string | null;
                            }[];
                        } | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    deleteSeason: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updateSeason: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    competitionNames?: {
                        en: string;
                        es: string;
                    };
                    name?: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        competition: {
                            id: string;
                            names: {
                                en: string;
                                es: string;
                            };
                        };
                        teamCount: number;
                        knownTeams: number;
                        matchCount: number;
                        missingResults: number;
                        createdAt: string;
                        updatedAt: string;
                        stages: {
                            id: string;
                            kind: "table" | "knockout";
                            groups: {
                                id: string;
                                name: string | null;
                                teamCount: number;
                            }[];
                            rounds: {
                                id: string;
                                kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                                position: number;
                                matchCount: number;
                                knownMatches: number;
                                missingResults: number;
                            }[];
                        }[];
                        teams: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                            playerCount: number;
                        }[];
                        matchesWithoutResult: {
                            id: string;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            resultMissing: boolean;
                        }[];
                        bracket: {
                            flaws: {
                                code: "matches_missing" | "number_missing" | "number_twice" | "origin_missing" | "origin_unknown" | "origin_twice" | "goes_nowhere";
                                roundId: string;
                                match: {
                                    id: string;
                                    roundId: string;
                                    number: number | null;
                                    kickOff: string;
                                    homeTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    awayTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    homeOrigin: string | null;
                                    awayOrigin: string | null;
                                    result: {
                                        afterNinetyMinutes: {
                                            home: number;
                                            away: number;
                                        };
                                        afterExtraTime: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        shootOut: {
                                            home: number;
                                            away: number;
                                        } | null;
                                        bestPlayerId: string | null;
                                    } | null;
                                    resultMissing: boolean;
                                } | null;
                                origin: string | null;
                            }[];
                        } | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    readTeams: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    text: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        teams: {
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                            country: boolean;
                        }[];
                        problems: {
                            line: number;
                            text: string;
                            code: "group_unknown" | "group_missing" | "group_full" | "team_twice" | "name_too_long";
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    addTeams: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    teams: {
                        groupId: string | null;
                        names: {
                            en: string;
                            es: string;
                        };
                    }[];
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getTeam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                teamId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        groupId: string | null;
                        names: {
                            en: string;
                            es: string;
                        };
                        seasonId: string;
                        players: {
                            id: string;
                            name: string;
                            position: "goalkeeper" | "defender" | "midfielder" | "forward";
                            shirtNumber: number | null;
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removeTeam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                teamId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updateTeam: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                teamId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    groupId?: string | null;
                    names?: {
                        en: string;
                        es: string;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        groupId: string | null;
                        names: {
                            en: string;
                            es: string;
                        };
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    readPlayers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                teamId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    text: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        players: {
                            name: string;
                            position: "goalkeeper" | "defender" | "midfielder" | "forward";
                            shirtNumber: number | null;
                        }[];
                        problems: {
                            line: number;
                            text: string;
                            code: "position_unknown" | "position_missing" | "player_twice" | "number_twice" | "name_missing" | "name_too_long";
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    addPlayers: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                teamId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    players: {
                        name: string;
                        position: "goalkeeper" | "defender" | "midfielder" | "forward";
                        shirtNumber: number | null;
                    }[];
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            name: string;
                            position: "goalkeeper" | "defender" | "midfielder" | "forward";
                            shirtNumber: number | null;
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removePlayer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                playerId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updatePlayer: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                playerId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    position?: "goalkeeper" | "defender" | "midfielder" | "forward";
                    shirtNumber?: number | null;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        position: "goalkeeper" | "defender" | "midfielder" | "forward";
                        shirtNumber: number | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    readMatches: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    text: string;
                    timeZone: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        matches: {
                            matchId: string | null;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeamId: string | null;
                            awayTeamId: string | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                        }[];
                        unchanged: number;
                        timeZoneUsed: boolean;
                        problems: {
                            line: number;
                            text: string;
                            code: "team_unknown" | "date_unknown" | "date_missing" | "time_missing" | "round_unknown" | "round_full" | "groups_differ" | "team_busy" | "teams_met";
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    saveMatches: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                seasonId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    matches: {
                        matchId: string | null;
                        roundId: string;
                        kickOff: string;
                        homeTeamId: string | null;
                        awayTeamId: string | null;
                        number?: number | null;
                        homeOrigin?: string | null;
                        awayOrigin?: string | null;
                    }[];
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            resultMissing: boolean;
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getRound: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                roundId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                        position: number;
                        seasonId: string;
                        stage: "table" | "knockout";
                        matchCount: number;
                        matches: {
                            id: string;
                            roundId: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            resultMissing: boolean;
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getMatch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                matchId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        roundId: string;
                        number: number | null;
                        kickOff: string;
                        homeTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        awayTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        homeOrigin: string | null;
                        awayOrigin: string | null;
                        result: {
                            afterNinetyMinutes: {
                                home: number;
                                away: number;
                            };
                            afterExtraTime: {
                                home: number;
                                away: number;
                            } | null;
                            shootOut: {
                                home: number;
                                away: number;
                            } | null;
                            bestPlayerId: string | null;
                        } | null;
                        resultMissing: boolean;
                        seasonId: string;
                        stage: "table" | "knockout";
                        round: {
                            id: string;
                            kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                            position: number;
                        };
                        pickCount: number;
                        winnerPickCount: number;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removeMatch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                matchId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updateMatch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                matchId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    kickOff?: string;
                    homeTeamId?: string | null;
                    awayTeamId?: string | null;
                    number?: number | null;
                    homeOrigin?: string | null;
                    awayOrigin?: string | null;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        roundId: string;
                        number: number | null;
                        kickOff: string;
                        homeTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        awayTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        homeOrigin: string | null;
                        awayOrigin: string | null;
                        result: {
                            afterNinetyMinutes: {
                                home: number;
                                away: number;
                            };
                            afterExtraTime: {
                                home: number;
                                away: number;
                            } | null;
                            shootOut: {
                                home: number;
                                away: number;
                            } | null;
                            bestPlayerId: string | null;
                        } | null;
                        resultMissing: boolean;
                        seasonId: string;
                        stage: "table" | "knockout";
                        round: {
                            id: string;
                            kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                            position: number;
                        };
                        pickCount: number;
                        winnerPickCount: number;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    saveResult: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                matchId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    afterNinetyMinutes: {
                        home: number;
                        away: number;
                    };
                    afterExtraTime: {
                        home: number;
                        away: number;
                    } | null;
                    shootOut: {
                        home: number;
                        away: number;
                    } | null;
                    bestPlayerId: string | null;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        afterNinetyMinutes: {
                            home: number;
                            away: number;
                        };
                        afterExtraTime: {
                            home: number;
                            away: number;
                        } | null;
                        shootOut: {
                            home: number;
                            away: number;
                        } | null;
                        bestPlayerId: string | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removeResult: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                matchId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listOpenSeasons: {
        parameters: {
            query?: {
                sort?: "createdAt" | "-createdAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                            createdAt: string;
                            updatedAt: string;
                            games: ("match_scores" | "bracket")[];
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listPools: {
        parameters: {
            query?: {
                sort?: "joinedAt" | "-joinedAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            shortId: string;
                            name: string;
                            season: {
                                id: string;
                                name: string;
                                competition: {
                                    id: string;
                                    names: {
                                        en: string;
                                        es: string;
                                    };
                                };
                            };
                            memberCount: number;
                            adminCount: number;
                            inviteCode: string;
                            joining: "at_once" | "after_approval";
                            memberLimit: number;
                            requestCount: number | null;
                            games: ("match_scores" | "bracket")[];
                            picksLock: {
                                at: "kick_off" | "round_start";
                            } | {
                                at: "date";
                                date: string;
                            };
                            missingPicks: number;
                            memberId: string;
                            role: "admin" | "member";
                            joinedAt: string;
                            note: {
                                text: string;
                                by: string | null;
                                pinnedAt: string;
                            } | null;
                            createdAt: string;
                            updatedAt: string;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    createPool: {
        parameters: {
            query?: never;
            header?: {
                "accept-language"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    name: string;
                    seasonId: string;
                    ruleSet?: "classic" | "simple" | "four_three_two";
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        shortId: string;
                        name: string;
                        season: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                        };
                        memberCount: number;
                        adminCount: number;
                        inviteCode: string;
                        joining: "at_once" | "after_approval";
                        memberLimit: number;
                        requestCount: number | null;
                        games: ("match_scores" | "bracket")[];
                        picksLock: {
                            at: "kick_off" | "round_start";
                        } | {
                            at: "date";
                            date: string;
                        };
                        missingPicks: number;
                        memberId: string;
                        role: "admin" | "member";
                        joinedAt: string;
                        note: {
                            text: string;
                            by: string | null;
                            pinnedAt: string;
                        } | null;
                        createdAt: string;
                        updatedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPool: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        shortId: string;
                        name: string;
                        season: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                        };
                        memberCount: number;
                        adminCount: number;
                        inviteCode: string;
                        joining: "at_once" | "after_approval";
                        memberLimit: number;
                        requestCount: number | null;
                        games: ("match_scores" | "bracket")[];
                        picksLock: {
                            at: "kick_off" | "round_start";
                        } | {
                            at: "date";
                            date: string;
                        };
                        missingPicks: number;
                        memberId: string;
                        role: "admin" | "member";
                        joinedAt: string;
                        note: {
                            text: string;
                            by: string | null;
                            pinnedAt: string;
                        } | null;
                        createdAt: string;
                        updatedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updatePool: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    name?: string;
                    joining?: "at_once" | "after_approval";
                    memberLimit?: number;
                    picksLock?: {
                        at: "kick_off" | "round_start";
                    } | {
                        at: "date";
                        date: string;
                    };
                    note?: string | null;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        shortId: string;
                        name: string;
                        season: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                        };
                        memberCount: number;
                        adminCount: number;
                        inviteCode: string;
                        joining: "at_once" | "after_approval";
                        memberLimit: number;
                        requestCount: number | null;
                        games: ("match_scores" | "bracket")[];
                        picksLock: {
                            at: "kick_off" | "round_start";
                        } | {
                            at: "date";
                            date: string;
                        };
                        missingPicks: number;
                        memberId: string;
                        role: "admin" | "member";
                        joinedAt: string;
                        note: {
                            text: string;
                            by: string | null;
                            pinnedAt: string;
                        } | null;
                        createdAt: string;
                        updatedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listPoolMembers: {
        parameters: {
            query?: {
                sort?: "joinedAt" | "-joinedAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            name: string;
                            you: boolean;
                            role: "admin" | "member";
                            joinedAt: string;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    letInPoolMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    requestId: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        you: boolean;
                        role: "admin" | "member";
                        joinedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listPoolChanges: {
        parameters: {
            query?: {
                kind?: "pool_made" | "member_joined" | "member_let_in" | "joining_at_once" | "joining_after_approval" | "link_replaced" | "admin_passed_on" | "admin_named" | "admin_revoked" | "admin_stepped_down" | "member_left" | "member_removed" | "rules_changed" | "name_changed" | "limit_changed" | "note_pinned" | "note_removed" | "lock_changed";
                sort?: "createdAt" | "-createdAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            kind: "pool_made" | "member_joined" | "member_let_in" | "joining_at_once" | "joining_after_approval" | "link_replaced" | "admin_passed_on" | "admin_named" | "admin_revoked" | "admin_stepped_down" | "member_left" | "member_removed" | "rules_changed" | "name_changed" | "limit_changed" | "note_pinned" | "note_removed" | "lock_changed";
                            by: string | null;
                            about: string | null;
                            rules: {
                                before: {
                                    matchScores: {
                                        exactScore: number;
                                        goalDifference: number;
                                        outcome: number;
                                    };
                                    bracket?: {
                                        roundOf32: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        roundOf16: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        quarterFinals: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        semiFinals: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        final: number;
                                        champion: number;
                                        thirdPlace: number;
                                    };
                                };
                                after: {
                                    matchScores: {
                                        exactScore: number;
                                        goalDifference: number;
                                        outcome: number;
                                    };
                                    bracket?: {
                                        roundOf32: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        roundOf16: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        quarterFinals: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        semiFinals: {
                                            exactMatch: number;
                                            rightRound: number;
                                        };
                                        final: number;
                                        champion: number;
                                        thirdPlace: number;
                                    };
                                };
                            } | null;
                            name: {
                                before: string;
                                after: string;
                            } | null;
                            memberLimit: {
                                before: number;
                                after: number;
                            } | null;
                            picksLock: {
                                before: {
                                    at: "kick_off" | "round_start";
                                } | {
                                    at: "date";
                                    date: string;
                                };
                                after: {
                                    at: "kick_off" | "round_start";
                                } | {
                                    at: "date";
                                    date: string;
                                };
                            } | null;
                            createdAt: string;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    replaceInvitation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        code: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listRuleSets: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: "classic" | "simple" | "four_three_two";
                            rules: {
                                matchScores: {
                                    exactScore: number;
                                    goalDifference: number;
                                    outcome: number;
                                };
                                bracket?: {
                                    roundOf32: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    roundOf16: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    quarterFinals: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    semiFinals: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    final: number;
                                    champion: number;
                                    thirdPlace: number;
                                };
                            };
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPoolRules: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        matchScores: {
                            exactScore: number;
                            goalDifference: number;
                            outcome: number;
                        };
                        bracket?: {
                            roundOf32: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            roundOf16: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            quarterFinals: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            semiFinals: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            final: number;
                            champion: number;
                            thirdPlace: number;
                        };
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    savePoolRules: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    matchScores: {
                        exactScore: number;
                        goalDifference: number;
                        outcome: number;
                    };
                    bracket?: {
                        roundOf32: {
                            exactMatch: number;
                            rightRound: number;
                        };
                        roundOf16: {
                            exactMatch: number;
                            rightRound: number;
                        };
                        quarterFinals: {
                            exactMatch: number;
                            rightRound: number;
                        };
                        semiFinals: {
                            exactMatch: number;
                            rightRound: number;
                        };
                        final: number;
                        champion: number;
                        thirdPlace: number;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        matchScores: {
                            exactScore: number;
                            goalDifference: number;
                            outcome: number;
                        };
                        bracket?: {
                            roundOf32: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            roundOf16: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            quarterFinals: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            semiFinals: {
                                exactMatch: number;
                                rightRound: number;
                            };
                            final: number;
                            champion: number;
                            thirdPlace: number;
                        };
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPoolStandings: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        members: {
                            id: string;
                            name: string;
                            you: boolean;
                            position: number;
                            points: number;
                            matchScores: {
                                points: number;
                                exactScore: number;
                                goalDifference: number;
                                outcome: number;
                            };
                            bracket: {
                                points: number;
                            } | null;
                            movement: number | null;
                        }[];
                        latestRound: {
                            id: string;
                            kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                            position: number;
                            members: {
                                id: string;
                                name: string;
                                you: boolean;
                                position: number;
                                points: number;
                                matchScores: {
                                    points: number;
                                    exactScore: number;
                                    goalDifference: number;
                                    outcome: number;
                                };
                                bracket: {
                                    points: number;
                                } | null;
                            }[];
                        } | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listPoolRounds: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                            position: number;
                            stage: "table" | "knockout";
                            current: boolean;
                            due: boolean;
                            nearest: boolean;
                            knownMatches: number;
                            openMatches: number;
                            missingPicks: number;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPoolRound: {
        parameters: {
            query?: {
                memberId?: string;
            };
            header?: never;
            path: {
                poolId: string;
                roundId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                        position: number;
                        stage: "table" | "knockout";
                        current: boolean;
                        due: boolean;
                        nearest: boolean;
                        knownMatches: number;
                        openMatches: number;
                        missingPicks: number;
                        asOf: string;
                        matches: {
                            id: string;
                            number: number | null;
                            kickOff: string;
                            homeTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            awayTeam: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            } | null;
                            homeOrigin: string | null;
                            awayOrigin: string | null;
                            result: {
                                afterNinetyMinutes: {
                                    home: number;
                                    away: number;
                                };
                                afterExtraTime: {
                                    home: number;
                                    away: number;
                                } | null;
                                shootOut: {
                                    home: number;
                                    away: number;
                                } | null;
                                bestPlayerId: string | null;
                            } | null;
                            locksAt: string;
                            open: boolean;
                            pick: {
                                home: number;
                                away: number;
                                updatedAt: string | null;
                            } | null;
                            earned: {
                                rule: "exact_score" | "goal_difference" | "outcome";
                                points: number;
                            } | null;
                        }[];
                        bracket: {
                            matchId: string;
                            team: {
                                id: string;
                                groupId: string | null;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                            rule: "exact_match" | "right_round" | "champion" | "third_place";
                            points: number;
                        }[];
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPoolMatch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                matchId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        number: number | null;
                        kickOff: string;
                        homeTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        awayTeam: {
                            id: string;
                            groupId: string | null;
                            names: {
                                en: string;
                                es: string;
                            };
                        } | null;
                        homeOrigin: string | null;
                        awayOrigin: string | null;
                        result: {
                            afterNinetyMinutes: {
                                home: number;
                                away: number;
                            };
                            afterExtraTime: {
                                home: number;
                                away: number;
                            } | null;
                            shootOut: {
                                home: number;
                                away: number;
                            } | null;
                            bestPlayerId: string | null;
                        } | null;
                        locksAt: string;
                        open: boolean;
                        pick: {
                            home: number;
                            away: number;
                            updatedAt: string;
                        } | null;
                        earned: {
                            rule: "exact_score" | "goal_difference" | "outcome";
                            points: number;
                        } | null;
                        asOf: string;
                        round: {
                            id: string;
                            kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                            position: number;
                            stage: "table" | "knockout";
                        };
                        picks: {
                            id: string;
                            name: string;
                            you: boolean;
                            pick: {
                                home: number;
                                away: number;
                            } | null;
                            earned: {
                                rule: "exact_score" | "goal_difference" | "outcome";
                                points: number;
                            } | null;
                        }[] | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    saveScorePick: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                matchId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    home: number;
                    away: number;
                    homeTeamId: string;
                    awayTeamId: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        home: number;
                        away: number;
                        updatedAt: string;
                        matchId: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getBracketPicks: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        asOf: string;
                        locksAt: string | null;
                        open: boolean;
                        tree: {
                            groups: {
                                id: string;
                                name: string;
                                teams: {
                                    id: string;
                                    groupId: string | null;
                                    names: {
                                        en: string;
                                        es: string;
                                    };
                                }[];
                                pick: {
                                    teamIds: (string | null)[];
                                    wildCard: boolean;
                                    updatedAt: string;
                                } | null;
                            }[];
                            rounds: {
                                id: string;
                                kind: "matchday" | "round_of_32" | "round_of_16" | "quarter_finals" | "semi_finals" | "third_place" | "final";
                                position: number;
                                matches: {
                                    id: string;
                                    number: number | null;
                                    kickOff: string;
                                    homeTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    awayTeam: {
                                        id: string;
                                        groupId: string | null;
                                        names: {
                                            en: string;
                                            es: string;
                                        };
                                    } | null;
                                    homeOrigin: string | null;
                                    awayOrigin: string | null;
                                    pick: {
                                        teamId: string;
                                        updatedAt: string;
                                    } | null;
                                }[];
                            }[];
                        } | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    saveGroupPick: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                groupId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    teamIds: (string | null)[];
                    wildCard: boolean;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        teamIds: (string | null)[];
                        wildCard: boolean;
                        updatedAt: string;
                        groupId: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    saveWinnerPick: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                matchId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    teamId: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        teamId: string;
                        updatedAt: string;
                        matchId: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    getPoolMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                memberId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        you: boolean;
                        role: "admin" | "member";
                        joinedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    removePoolMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                memberId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    updatePoolMember: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                memberId: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    role: "admin" | "member";
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: string;
                        name: string;
                        you: boolean;
                        role: "admin" | "member";
                        joinedAt: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listInvitations: {
        parameters: {
            query: {
                code: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            name: string;
                            season: {
                                id: string;
                                name: string;
                                competition: {
                                    id: string;
                                    names: {
                                        en: string;
                                        es: string;
                                    };
                                };
                            };
                            memberCount: number;
                            joining: "at_once" | "after_approval";
                            rules: {
                                matchScores: {
                                    exactScore: number;
                                    goalDifference: number;
                                    outcome: number;
                                };
                                bracket?: {
                                    roundOf32: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    roundOf16: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    quarterFinals: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    semiFinals: {
                                        exactMatch: number;
                                        rightRound: number;
                                    };
                                    final: number;
                                    champion: number;
                                    thirdPlace: number;
                                };
                            };
                            admins: string[];
                            full: boolean;
                            standing: "new" | "asked" | "member";
                            shortId: string | null;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    acceptInvitation: {
        parameters: {
            query?: never;
            header?: {
                "accept-language"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    code: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        name: string;
                        season: {
                            id: string;
                            name: string;
                            competition: {
                                id: string;
                                names: {
                                    en: string;
                                    es: string;
                                };
                            };
                        };
                        memberCount: number;
                        joining: "at_once" | "after_approval";
                        rules: {
                            matchScores: {
                                exactScore: number;
                                goalDifference: number;
                                outcome: number;
                            };
                            bracket?: {
                                roundOf32: {
                                    exactMatch: number;
                                    rightRound: number;
                                };
                                roundOf16: {
                                    exactMatch: number;
                                    rightRound: number;
                                };
                                quarterFinals: {
                                    exactMatch: number;
                                    rightRound: number;
                                };
                                semiFinals: {
                                    exactMatch: number;
                                    rightRound: number;
                                };
                                final: number;
                                champion: number;
                                thirdPlace: number;
                            };
                        };
                        admins: string[];
                        full: boolean;
                        standing: "new" | "asked" | "member";
                        shortId: string | null;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            429: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    listPoolRequests: {
        parameters: {
            query?: {
                sort?: "createdAt" | "-createdAt";
                limit?: number;
                cursor?: string;
            };
            header?: never;
            path: {
                poolId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        items: {
                            id: string;
                            name: string;
                            createdAt: string;
                        }[];
                        nextCursor?: string;
                    };
                };
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
    declinePoolRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                poolId: string;
                requestId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            401: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        type: string;
                        title: string;
                        status: number;
                        detail: string;
                        instance: string;
                        code: string;
                        params: {
                            [key: string]: unknown;
                        };
                    };
                };
            };
        };
    };
}
