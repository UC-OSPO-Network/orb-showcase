"use client";
import React, { useEffect, useState } from "react";
import { useRepositoriesStore } from "@/store/repositories";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { RepositoryFilters } from "@/components/RepositoryFilters/RepositoryFilters";
import { RepositoryGrid } from "@/components/RepositoryGrid/RepositoryGrid";
import { RepositoryPagination } from "@/components/RepositoryPagination/RepositoryPagination";
import { RepositoryEmptyState } from "@/components/RepositoryEmptyState/RepositoryEmptyState";
import { RepositoryErrorState } from "@/components/RepositoryErrorState/RepositoryErrorState";
import { RepositoryLoadingGrid } from "@/components/RepositoryLoadingGrid/RepositoryLoadingGrid";
import fuzzysort from "fuzzysort";

type Repository = {
  full_name: string;
  description?: string;
  language?: string;
  license?: string;
  owner?: string;
  contributors?: number;
  stargazers_count?: number;
  created_at?: string;
  updated_at?: string;
  pushed_at?: string;
  readme?: string;
  default_branch?: string;
  topic_area_ai?: string;
  university?: string;
  funder1?: string;
  grant_number1_1?: string;
  grant_number1_2?: string;
  grant_number1_3?: string;
  funder2?: string;
  grant_number2_1?: string;
  grant_number2_2?: string;
  grant_number2_3?: string;
  // add other fields as needed
};

type RepositoriesPageClientProps = {
  apiUrl: string;
};

export function RepositoriesPageClient({ apiUrl }: RepositoriesPageClientProps) {
  const repositories: Repository[] = useRepositoriesStore((state) => state.repositories);
  const setRepositories = useRepositoriesStore((state) => state.setRepositories);
  // Use zustand for filters
  const searchTerm = useRepositoriesStore((state) => state.searchTerm);
  const setSearchTerm = useRepositoriesStore((state) => state.setSearchTerm);
  const universitiesSelected = useRepositoriesStore((state) => state.universitiesSelected);
  const setUniversitiesSelected = useRepositoriesStore((state) => state.setUniversitiesSelected);
  const languagesSelected = useRepositoriesStore((state) => state.languagesSelected);
  const setLanguagesSelected = useRepositoriesStore((state) => state.setLanguagesSelected);
  const licensesSelected = useRepositoriesStore((state) => state.licensesSelected);
  const setLicensesSelected = useRepositoriesStore((state) => state.setLicensesSelected);
  const ownersSelected = useRepositoriesStore((state) => state.ownersSelected);
  const setOwnersSelected = useRepositoriesStore((state) => state.setOwnersSelected);
  const topicsSelected = useRepositoriesStore((state) => state.topicsSelected);
  const setTopicsSelected = useRepositoriesStore((state) => state.setTopicsSelected);
  const searchParams = useSearchParams();

  // Fetch filter options
  const { data: universities = [] } = useQuery({
    queryKey: ["universities"],
    queryFn: () => fetch(`${apiUrl}/universities`).then(res => res.json()),
  });
  const { data: languages = [] } = useQuery({
    queryKey: ["languages"],
    queryFn: () => fetch(`${apiUrl}/languages`).then(res => res.json()),
  });
  const { data: licenses = [] } = useQuery({
    queryKey: ["licenses"],
    queryFn: () => fetch(`${apiUrl}/licenses`).then(res => res.json()),
  });
  const { data: organizations = [] } = useQuery({
    queryKey: ["organizations"],
    queryFn: () => fetch(`${apiUrl}/organizations`).then(res => res.json()),
  });
  const { data: topics = [] } = useQuery({
    queryKey: ["topics"],
    queryFn: () => fetch(`${apiUrl}/topics`).then(res => res.json()),
  });
  

  // Fetch all repositories once on mount
  const [isLoading, setIsLoading] = useState(false);
  const [isError, setIsError] = useState(false);
  const [sortBy, setSortBy] = useState("updated");

  useEffect(() => {
    let ignore = false;
    async function fetchRepos() {
      setIsLoading(true);
      setIsError(false);
      try {
        const res = await fetch(`${apiUrl}/repositories`);
        const data = await res.json();
        if (!ignore) setRepositories(data);
      } catch {
        if (!ignore) setIsError(true);
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }
    if (repositories.length === 0) fetchRepos();
    return () => { ignore = true; };
  }, [apiUrl, setRepositories, repositories.length]);

  // Sync search param to state
  useEffect(() => {
    const urlSearch = searchParams.get("search");
    if (urlSearch) setSearchTerm(urlSearch);
  }, [searchParams, setSearchTerm]);

  // Client-side filtering (all filters and search)
  const filteredRepositories = React.useMemo(() => {
    if (!repositories) return [];
    let result = repositories;
    if (universitiesSelected.length > 0) result = result.filter(r => r.university && universitiesSelected.includes(r.university));
    if (languagesSelected.length > 0) result = result.filter(r => r.language && languagesSelected.includes(r.language));
    if (licensesSelected.length > 0) result = result.filter(r => r.license && licensesSelected.includes(r.license));
    if (ownersSelected.length > 0) result = result.filter(r => r.owner && ownersSelected.includes(r.owner));
    if (topicsSelected.length > 0) result = result.filter(r => r.topic_area_ai && topicsSelected.includes(r.topic_area_ai));
    if (searchTerm.trim()) {
      const fuzzy = fuzzysort.go(
        searchTerm,
        result,
        { keys: ["full_name", "description"], threshold: -10000, limit: 50 }
      );
      result = fuzzy.map(r => r.obj);
    }
    result = [...result].sort((a, b) => {
      if (sortBy === "stars") {
        return (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0);
      }
      if (sortBy === "name") {
        return a.full_name.localeCompare(b.full_name);
      }
      const aUpdated = new Date(a.pushed_at ?? a.updated_at ?? 0).getTime();
      const bUpdated = new Date(b.pushed_at ?? b.updated_at ?? 0).getTime();
      return bUpdated - aUpdated;
    });
    return result;
  }, [repositories, universitiesSelected, languagesSelected, licensesSelected, ownersSelected, topicsSelected, searchTerm, sortBy]);

  // Pagination state
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(20);
  React.useEffect(() => { setPage(1); }, [searchTerm, universitiesSelected, languagesSelected, licensesSelected, ownersSelected, topicsSelected, repositories, sortBy]);
  const totalItems = filteredRepositories.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const pagedRepositories = React.useMemo(() =>
    filteredRepositories.slice((page - 1) * pageSize, page * pageSize),
    [filteredRepositories, page, pageSize]
  );

  const handleApplyFilters = () => {}; // No-op, all filtering is client-side

  const handleResetFilters = () => {
    setSearchTerm("");
    setUniversitiesSelected([]);
    setLanguagesSelected([]);
    setLicensesSelected([]);
    setOwnersSelected([]);
    setTopicsSelected([]);
    setSortBy("updated");
    setPage(1);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-1 py-10">
        <div className="container mx-auto px-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8 gap-4">
            <h1 className="text-3xl font-bold text-sky-800 flex-1 truncate">Browse Repositories</h1>
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center gap-2 md:ml-auto md:order-1 order-2">
                <label htmlFor="repository-sort" className="text-gray-600 text-sm">
                  Sort by
                </label>
                <select
                  id="repository-sort"
                  aria-label="Sort repositories"
                  className="h-8 text-sm border-gray-300 rounded-md border px-2 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  value={sortBy}
                  onChange={e => setSortBy(e.target.value)}
                >
                  <option value="updated">Recently updated</option>
                  <option value="stars">Most stars</option>
                  <option value="name">Name A-Z</option>
                </select>
              </div>
              <div className="flex items-center gap-2 md:ml-auto md:order-2 order-1">
                <span className="text-gray-600 text-sm">Show</span>
                <select
                  className="w-[70px] h-8 text-sm border-gray-300 rounded-md border focus:outline-none focus:ring-amber-400a text-center"
                  value={pageSize}
                  onChange={e => setPageSize(Number(e.target.value))}
                >
                  {[10, 20, 30, 40].map(n => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
                <span className="text-gray-600 text-sm">per page</span>
              </div>
            </div>
          </div>
          <div className="grid gap-6 md:grid-cols-[250px_1fr] w-full">
            <div>
              <RepositoryFilters
                searchTerm={searchTerm}
                setSearchTerm={setSearchTerm}
                universitiesSelected={universitiesSelected}
                setUniversitiesSelected={setUniversitiesSelected}
                languagesSelected={languagesSelected}
                setLanguagesSelected={setLanguagesSelected}
                licensesSelected={licensesSelected}
                setLicensesSelected={setLicensesSelected}
                ownersSelected={ownersSelected}
                setOwnersSelected={setOwnersSelected}
                universities={universities}
                languages={languages}
                licenses={licenses}
                organizations={organizations}
                topics={topics}
                topicsSelected={topicsSelected}
                setTopicsSelected={setTopicsSelected}
                onApplyFilters={handleApplyFilters}
                onResetFilters={handleResetFilters}
              />
            </div>
            <div className="space-y-6">
              {isLoading ? (
                <RepositoryLoadingGrid />
              ) : isError ? (
                <RepositoryErrorState error={null} />
              ) : pagedRepositories.length === 0 ? (
                <RepositoryEmptyState />
              ) : (
                <>
                  <span className="font-bold text-sky-800 text-sm block mb-2">
                    Showing {pagedRepositories.length} of {totalItems} projects
                  </span>
                  <RepositoryGrid repositories={pagedRepositories} />
                </>
              )}
              <RepositoryPagination
                page={page}
                totalPages={totalPages}
                setPage={setPage}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}