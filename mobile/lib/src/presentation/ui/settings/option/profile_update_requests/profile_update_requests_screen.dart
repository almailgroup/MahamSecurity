import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/profile_update_request_model.dart';
import 'package:security_saas/src/data/repository/profile_update_request_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_event.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

// ─────────────────────────────────────────────────────────────────────────────
//  Entry point — provides the BLoC
// ─────────────────────────────────────────────────────────────────────────────

class ProfileUpdateRequestsScreen extends StatelessWidget {
  const ProfileUpdateRequestsScreen({super.key, this.embedded = false});

  final bool embedded;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isCompanyOrSupervisor = userType == UserType.company || userType == UserType.companyRole;
    final canView =
        userType != UserType.companyRole ||
        rolePermissionList.contains(RolePermissionEnum.profileUpdateRequestList.key);

    if (!canView) {
      return _ProfileUpdateRequestsDenied(embedded: embedded);
    }

    return BlocProvider(
      create: (context) {
        final bloc = ProfileUpdateRequestBloc(
          repository: RepositoryProvider.of<ProfileUpdateRequestRepository>(context),
          companyRepository: RepositoryProvider.of<CompanyRepository>(context),
          loadingHandler: LoadingDialogHandler(context: context),
        );
        if (isCompanyOrSupervisor) {
          bloc.add(const GetFilterSites());
        }
        return bloc;
      },
      child: _ProfileUpdateRequestsView(embedded: embedded),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Stateful view
// ─────────────────────────────────────────────────────────────────────────────

class _ProfileUpdateRequestsDenied extends StatefulWidget {
  const _ProfileUpdateRequestsDenied({required this.embedded});

  final bool embedded;

  @override
  State<_ProfileUpdateRequestsDenied> createState() => _ProfileUpdateRequestsDeniedState();
}

class _ProfileUpdateRequestsDeniedState extends State<_ProfileUpdateRequestsDenied> {
  @override
  void initState() {
    super.initState();
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType == UserType.companyRole.value) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: widget.embedded ? null : CustomAppBar(title: context.localizations.profileUpdateRequests),
      body: const SafeArea(top: false, child: AccessDeniedView()),
    );
  }
}

class _ProfileUpdateRequestsView extends StatefulWidget {
  const _ProfileUpdateRequestsView({this.embedded = false});

  final bool embedded;

  @override
  State<_ProfileUpdateRequestsView> createState() => _ProfileUpdateRequestsViewState();
}

class _ProfileUpdateRequestsViewState extends State<_ProfileUpdateRequestsView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType == UserType.companyRole.value) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  // ─── Build ───────────────────────────────────────────────────────────────

  @override
  Widget build(BuildContext context) {
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<ProfileUpdateRequestBloc>();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.profileUpdateRequestList.key);

    if (!canView) {
      return Scaffold(
        appBar: widget.embedded
            ? null
            : CustomAppBar(
                title: context.localizations.profileUpdateRequests,
              ),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: widget.embedded
          ? null
          : CustomAppBar(
              title: context.localizations.profileUpdateRequests,
            ),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            // Search & Filter Row
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
              child: BlocSelector<ProfileUpdateRequestBloc, PaginationListState<ProfileUpdateRequestModel>, bool>(
                selector: (_) => bloc.isFilterApplied,
                builder: (context, isFilterApplied) {
                  return SearchTextField(
                    controller: _searchController,
                    hasActiveFilter: isFilterApplied,
                    onChanged: (value) => bloc.add(SearchRequests(value)),
                    onTapFilter: () async {
                      final result = await showRequestsFilterDialog(
                        context: context,
                        siteList: bloc.siteList,
                        selectedCompanyStatus: bloc.companyStatusFilter,
                        selectedSiteStatus: bloc.siteStatusFilter,
                        selectedSiteId: bloc.siteIdFilter,
                        selectedFromDate: bloc.fromDateFilter,
                        selectedToDate: bloc.toDateFilter,
                        showSiteFilter: userType == UserType.company || userType == UserType.companyRole,
                        onClearFilter: isFilterApplied
                            ? () => bloc.add(const FilterRequests())
                            : null,
                      );
                      if (result != null) {
                        bloc.add(
                          FilterRequests(
                            companyStatus: result['companyStatus'] as int?,
                            siteStatus: result['siteStatus'] as int?,
                            siteId: result['siteId'] as String?,
                            fromDate: result['fromDate'] as String?,
                            toDate: result['toDate'] as String?,
                          ),
                        );
                      }
                    },
                  );
                },
              ),
            ),
            Expanded(
              child: BlocBuilder<ProfileUpdateRequestBloc, PaginationListState<ProfileUpdateRequestModel>>(
                builder: (context, state) {
                  final loading = state.loading;
                  final list = state.data;

                  return RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      bloc.add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                      child: CustomScrollView(
                        slivers: [
                          if (loading && list.isEmpty)
                            _buildShimmerList()
                          else if (!loading && list.isEmpty)
                            _buildEmptyState()
                          else ...[
                            SliverSafeArea(
                              top: false,
                              bottom: false,
                              minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: list.length,
                                separatorBuilder: (context, index) => const Gap(Spacing.normal),
                                itemBuilder: (context, index) {
                                  final item = list[index];
                                  return _ProfileUpdateRequestCard(item: item);
                                },
                              ),
                            ),
                            _buildBottomLoader(state),
                          ],
                          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  // ─── Empty state ─────────────────────────────────────────────────────────

  SliverFillRemaining _buildEmptyState() {
    return SliverFillRemaining(
      child: Center(
        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
          title: context.localizations.noRequestsFoundTitle,
          description: context.localizations.noRequestsFoundDescription,
        ),
      ),
    );
  }

  // ─── Shimmer list ────────────────────────────────────────────────────────

  SliverList _buildShimmerList() {
    return SliverList(
      delegate: SliverChildBuilderDelegate(
        (context, index) => const Padding(
          padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
          child: _ProfileUpdateRequestShimmer(),
        ),
        childCount: 5,
      ),
    );
  }

  // ─── Bottom loader ───────────────────────────────────────────────────────

  Widget _buildBottomLoader(PaginationListState<ProfileUpdateRequestModel> state) {
    final showSpacer = !state.reachAtEnd && state.data.isNotEmpty;
    return SliverVisibility(
      visible: showSpacer,
      sliver: const SliverMainAxisGroup(
        slivers: [
          SliverPadding(
            padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
            sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Request card widget
// ─────────────────────────────────────────────────────────────────────────────

class _ProfileUpdateRequestCard extends StatelessWidget {
  const _ProfileUpdateRequestCard({required this.item});

  final ProfileUpdateRequestModel item;

  @override
  Widget build(BuildContext context) {
    final companyStatus = CompanyProfileUpdateRequestStatus.fromValue(item.companyStatus);
    final siteStatus = SiteProfileUpdateRequestStatus.fromValue(item.siteStatus);
    final l10n = context.localizations;

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: InkWell(
          onTap: () async {
            final result = await context.push<bool>(
              '${context.currentPath}/profile-update-request-details',
              extra: {
                'bloc': context.read<ProfileUpdateRequestBloc>(),
                'item': item,
              },
            );
            if (result == true && context.mounted) {
              context.read<ProfileUpdateRequestBloc>().add(const RefreshPaginationList());
            }
          },
          borderRadius: ShapeBorderRadius.small,
          child: CommonCard(
            child: Padding(
              padding: const EdgeInsets.all(Spacing.medium),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Avatar
                      if (item.employee?.profileImage.isNullOrEmpty == false)
                        Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: context.colorScheme.outline.applyOpacity(0.15)),
                          ),
                          child: ClipOval(
                            child: NetworkImageBuilder(
                              imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${item.employee?.profileImage}',
                              fit: BoxFit.cover,
                              height: 48,
                              width: 48,
                              placeholderBuilder: (context) => const UserAvatar(),
                            ),
                          ),
                        )
                      else
                        CircleAvatar(
                          backgroundColor: context.colorScheme.primary.applyOpacity(0.08),
                          radius: 24,
                          child: Icon(Icons.person_outline, size: 22, color: context.colorScheme.primary),
                        ),
                      const Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              item.employee?.name ?? '—',
                              style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                            const Gap(Spacing.xSmall),
                            Row(
                              children: [
                                Icon(
                                  Icons.location_on_outlined,
                                  size: 14,
                                  color: context.colorScheme.onSurface.applyOpacity(0.45),
                                ),
                                const Gap(4),
                                Expanded(
                                  child: Text(
                                    item.site?.name ?? '—',
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.onSurface.applyOpacity(0.75),
                                      fontWeight: FontWeight.w500,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          IconButton(
                            visualDensity: VisualDensity.compact,
                            onPressed: () async {
                              final result = await context.push<bool>(
                                '${context.currentPath}/profile-update-request-details',
                                extra: {
                                  'bloc': context.read<ProfileUpdateRequestBloc>(),
                                  'item': item,
                                },
                              );
                              if (result == true && context.mounted) {
                                context.read<ProfileUpdateRequestBloc>().add(const RefreshPaginationList());
                              }
                            },
                            icon: const Icon(Icons.visibility_outlined),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const Gap(Spacing.medium),
                  Wrap(
                    spacing: Spacing.small,
                    runSpacing: Spacing.small,
                    alignment: WrapAlignment.spaceBetween,
                    children: [
                      _StatusBadge(status: siteStatus, labelPrefix: '${l10n.siteStatus}: '),
                      _StatusBadge(status: companyStatus, labelPrefix: '${l10n.companyStatus}: '),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Status badge
// ─────────────────────────────────────────────────────────────────────────────

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({this.status, this.labelPrefix = ''});

  final dynamic status;
  final String labelPrefix;

  @override
  Widget build(BuildContext context) {
    final String label = (status?.getLocalizedValue() as String?) ?? context.localizations.pending;
    final Color color = (status?.color as Color?) ?? const Color(0xFFF5AF19);

    return Container(
      decoration: BoxDecoration(
        borderRadius: ShapeBorderRadius.small,
        color: color.applyOpacity(0.06),
        border: Border.all(color: color.applyOpacity(0.2), width: 1),
      ),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          if (labelPrefix.isNotEmpty) ...[
            Text(
              labelPrefix,
              style: context.textTheme.labelSmall?.copyWith(
                color: context.colorScheme.onSurface.applyOpacity(0.55),
                fontWeight: FontWeight.normal,
              ),
            ),
          ],
          Container(
            width: 7,
            height: 7,
            decoration: BoxDecoration(
              color: color,
              shape: BoxShape.circle,
            ),
          ),
          const Gap(6),
          Text(
            label,
            style: context.textTheme.labelSmall?.copyWith(
              color: color,
              fontWeight: FontWeight.w600,
              letterSpacing: 0.2,
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Shimmer placeholder
// ─────────────────────────────────────────────────────────────────────────────

class _ProfileUpdateRequestShimmer extends StatelessWidget {
  const _ProfileUpdateRequestShimmer();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Padding(
            padding: EdgeInsets.all(Spacing.medium),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [TextShimmer(width: 140), Gap(4), TextShimmer(width: 80)],
                      ),
                    ),
                    TextShimmer(width: 80),
                  ],
                ),
                Gap(Spacing.medium),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [BoxShimmer(width: 100, height: 24), BoxShimmer(width: 100, height: 24)],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  Filter Dialog
// ─────────────────────────────────────────────────────────────────────────────

Future<Map<String, dynamic>?> showRequestsFilterDialog({
  required BuildContext context,
  required List<SiteData> siteList,
  int? selectedCompanyStatus,
  int? selectedSiteStatus,
  String? selectedSiteId,
  String? selectedFromDate,
  String? selectedToDate,
  bool showSiteFilter = true,
  VoidCallback? onClearFilter,
}) async {
  final l10n = context.localizations;
  final companyStatusOptions = [l10n.all, l10n.pending, l10n.approve, l10n.rejected];
  final siteStatusOptions = [l10n.all, l10n.approve, l10n.escalated];

  int? tempCompanyStatus = selectedCompanyStatus;
  int? tempSiteStatus = selectedSiteStatus;
  String? tempSiteId = selectedSiteId;
  final fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(selectedFromDate));
  final toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(selectedToDate));

  String getCompanyStatusLabel(int? val) {
    if (val == 0) return l10n.pending;
    if (val == 1) return l10n.approve;
    if (val == 2) return l10n.rejected;
    return l10n.all;
  }

  int? getCompanyStatusFromLabel(String label) {
    if (label == l10n.pending) return 0;
    if (label == l10n.approve) return 1;
    if (label == l10n.rejected) return 2;
    return null;
  }

  String getSiteStatusLabel(int? val) {
    if (val == 1) return l10n.approve;
    if (val == 3) return l10n.escalated;
    return l10n.all;
  }

  int? getSiteStatusFromLabel(String label) {
    if (label == l10n.approve) return 1;
    if (label == l10n.escalated) return 3;
    return null;
  }

  return await showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.profileUpdateRequests,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'companyStatus': tempCompanyStatus,
                'siteStatus': tempSiteStatus,
                'siteId': tempSiteId,
                'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                'toDate': CommonDateFilterField.toApiDate(toDateController.text),
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                ),
                // Company Status Filter
                InputFieldDecoration(
                  labelText: l10n.companyStatus,
                  child: CustomDropDown(
                    items: companyStatusOptions,
                    value: getCompanyStatusLabel(tempCompanyStatus),
                    onChanged: (value) {
                      setState(() {
                        tempCompanyStatus = getCompanyStatusFromLabel(value ?? l10n.all);
                      });
                    },
                    hintText: l10n.selectCompanyStatus,
                  ),
                ),
                // Site Status Filter
                InputFieldDecoration(
                  labelText: l10n.siteStatus,
                  child: CustomDropDown(
                    items: siteStatusOptions,
                    value: getSiteStatusLabel(tempSiteStatus),
                    onChanged: (value) {
                      setState(() {
                        tempSiteStatus = getSiteStatusFromLabel(value ?? l10n.all);
                      });
                    },
                    hintText: l10n.selectSiteStatus,
                  ),
                ),
                // Site Filter
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.site,
                    child: CustomDropDown(
                      items: [l10n.all, ...siteList.map((e) => e.name ?? '')],
                      value: tempSiteId == null
                          ? l10n.all
                          : siteList.firstWhereOrNull((e) => e.id == tempSiteId)?.name ?? l10n.all,
                      onChanged: (value) {
                        setState(() {
                          if (value == l10n.all) {
                            tempSiteId = null;
                          } else {
                            tempSiteId = siteList.firstWhereOrNull((e) => e.name == value)?.id;
                          }
                        });
                      },
                      hintText: l10n.selectSite,
                    ),
                  ),
              ],
            ),
          );
        },
      );
    },
  );
}
