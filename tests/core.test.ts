import test from "node:test";
import assert from "node:assert/strict";
import { authorized } from "../src/auth.js";
import { matchesDestination,campaignQuery,adDestinationsQuery } from "../src/queries.js";
test("authentication fails closed",()=>{assert.equal(authorized(undefined,"x".repeat(32)),false);assert.equal(authorized("Bearer abc","abc"),false);assert.equal(authorized("Bearer "+"x".repeat(32),"x".repeat(32)),true);assert.equal(authorized("Bearer "+"y".repeat(32),"x".repeat(32)),false)});
test("URL matching",()=>{assert.equal(matchesDestination("https://www.example.com/gift/?utm_source=x","https://example.com/gift"),true);assert.equal(matchesDestination("https://example.org/gift","https://example.com/gift"),false);assert.equal(matchesDestination("bad","https://example.com/gift"),false)});
test("fixed select queries",()=>{for(const q of [campaignQuery(),adDestinationsQuery()])assert.match(q,/^SELECT /)});
