import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/constants.dart';

enum SitesWithoutAssignmentKind { employee, supervisor }

class SitesWithoutGuardList extends StatefulWidget {
  const SitesWithoutGuardList({super.key, this.kind = SitesWithoutAssignmentKind.employee});

  final SitesWithoutAssignmentKind kind;

  @override
  State<SitesWithoutGuardList> createState() => _SitesWithoutGuardListState();
}

class _SitesWithoutGuardListState extends State<SitesWithoutGuardList> {
  final TextEditingController _searchController = TextEditingController();
  Timer? _debounce;
  List<SiteWithoutGuard> _sites = const [];
  List<SiteWithoutGuard> _allSites = const [];
  int _page = 1;

  bool get _isSupervisor => widget.kind == SitesWithoutAssignmentKind.supervisor;
  bool _loading = true;
  bool _loadingMore = false;
  bool _reachAtEnd = false;
  bool _failed = false;
  String _search = '';

  @override
  void initState() {
    super.initState();
    _load(reset: true);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  List<SiteWithoutGuard> _filterSites(List<SiteWithoutGuard> sites) {
    final query = _search.trim().toLowerCase();
    if (query.isEmpty) return sites;
    return sites
        .where(
          (site) => site.siteName.toLowerCase().contains(query) || site.email.toLowerCase().contains(query),
        )
        .toList();
  }

  Future<void> _load({required bool reset}) async {
    if (_isSupervisor) {
      await _loadUnassignedSites(reset: reset);
      return;
    }
    if (!reset && (_loading || _loadingMore || _reachAtEnd)) return;
    final nextPage = reset ? 1 : _page + 1;
    setState(() {
      _failed = false;
      if (reset) {
        _loading = true;
        _page = 1;
      } else {
        _loadingMore = true;
        _page = nextPage;
      }
    });

    try {
      final response = await RepositoryProvider.of<CompanyRepository>(context).getSitesWithoutAssignedGuard(
        page: nextPage,
        limit: AppConstants.pageSize,
        search: _search.isEmpty ? null : _search,
      );
      if (!mounted) return;
      setState(() {
        _sites = reset ? response : [..._sites, ...response];
        _reachAtEnd = response.length < AppConstants.pageSize;
        _loading = false;
        _loadingMore = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = reset;
        _loading = false;
        _loadingMore = false;
        if (!reset) _page = nextPage - 1;
      });
    }
  }

  Future<void> _loadUnassignedSites({required bool reset}) async {
    if (!reset && _allSites.isNotEmpty) {
      setState(() => _sites = _filterSites(_allSites));
      return;
    }
    setState(() {
      _failed = false;
      _loading = true;
      _loadingMore = false;
    });

    try {
      final response = await RepositoryProvider.of<CompanyRepository>(context).getUnassignedSiteManagements();
      if (!mounted) return;
      setState(() {
        _allSites = response;
        _sites = _filterSites(response);
        _reachAtEnd = true;
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _failed = true;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    if (_loading) {
      return ListView.separated(
        physics: const NeverScrollableScrollPhysics(),
        itemCount: 6,
        separatorBuilder: (context, index) => const Gap(Spacing.medium),
        itemBuilder: (context, index) => const _SiteWithoutGuardShimmer(),
      );
    }

    return Column(
      children: [
        SearchTextField(
          controller: _searchController,
          onChanged: (value) {
            if (_debounce?.isActive ?? false) _debounce?.cancel();
            _debounce = Timer(const Duration(milliseconds: 500), () {
              if (!mounted) return;
              _search = value.trim();
              if (_isSupervisor && _allSites.isNotEmpty) {
                setState(() => _sites = _filterSites(_allSites));
                return;
              }
              _load(reset: true);
            });
          },
        ),
        const Gap(Spacing.medium),
        Expanded(
          child: RefreshIndicator(
            onRefresh: () => _load(reset: true),
            child: _sites.isEmpty
                ? ListView(
                    physics: const AlwaysScrollableScrollPhysics(),
                    children: [
                      SizedBox(
                        height: MediaQuery.of(context).size.height * 0.45,
                        child: Center(
                          child: EmptyDataView(
                            icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                            title: _failed
                                ? (_isSupervisor ? l10n.sitesWithoutSupervisorError : l10n.sitesWithoutGuardError)
                                : (_isSupervisor ? l10n.sitesWithoutSupervisorEmpty : l10n.sitesWithoutGuardEmpty),
                          ),
                        ),
                      ),
                    ],
                  )
                : LoadMoreListener(
                    onScrollToEnd: () => _load(reset: false),
                    child: ListView.separated(
                      physics: const AlwaysScrollableScrollPhysics(),
                      itemCount: _sites.length + (_loadingMore ? 1 : 0),
                      separatorBuilder: (context, index) => const Gap(Spacing.medium),
                      itemBuilder: (context, index) {
                        if (index == _sites.length) {
                          return const Padding(
                            padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                            child: Center(child: LoadingIndicator(size: 30)),
                          );
                        }
                        final site = _sites[index];
                        return CommonCard(
                          padding: const EdgeInsets.all(Spacing.medium),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      site.siteName.isEmpty ? '-' : site.siteName,
                                      style: Theme.of(
                                        context,
                                      ).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                                    ),
                                    if (site.email.isNotEmpty) ...[
                                      const Gap(Spacing.xSmall),
                                      Text(site.email, style: Theme.of(context).textTheme.bodyMedium),
                                    ],
                                  ],
                                ),
                              ),
                              const Gap(Spacing.small),
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                decoration: BoxDecoration(
                                  color: AppColors.orange.withAlpha(20),
                                  borderRadius: BorderRadius.circular(24),
                                  border: Border.all(color: AppColors.orange.withAlpha(100)),
                                ),
                                child: Text(
                                  _isSupervisor ? l10n.noSupervisor : l10n.noGuard,
                                  style: const TextStyle(
                                    color: AppColors.orange,
                                    fontSize: 12,
                                    fontWeight: FontWeight.bold,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
          ),
        ),
      ],
    );
  }
}

class _SiteWithoutGuardShimmer extends StatelessWidget {
  const _SiteWithoutGuardShimmer();

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      padding: EdgeInsets.all(Spacing.medium),
      child: Row(
        children: [
          Expanded(child: TextShimmer(width: 160)),
          Gap(Spacing.small),
          BoxShimmer(width: 72, height: 28, radius: 24),
        ],
      ),
    );
  }
}
