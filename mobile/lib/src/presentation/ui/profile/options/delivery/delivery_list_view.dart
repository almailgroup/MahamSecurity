import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/delivery_support.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/logic/delivery_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/widgets/delivery_filter_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/widgets/delivery_form_sheet.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class DeliveryListScreen extends StatelessWidget {
  const DeliveryListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => DeliveryListBloc(
        const PaginationListState<DeliveryRecord>(),
        repository: RepositoryProvider.of<DeliveryRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _DeliveryListBody(),
    );
  }
}

class _DeliveryListBody extends StatefulWidget {
  const _DeliveryListBody();

  @override
  State<_DeliveryListBody> createState() => _DeliveryListBodyState();
}

class _DeliveryListBodyState extends State<_DeliveryListBody> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _openCreate(DeliveryFormMode mode) async {
    final result = await showDeliveryFormSheet(context, mode: mode);
    if (result == null || !mounted || result.deliveryTypeId == null) return;
    final success = await context.read<DeliveryListBloc>().createDelivery(
      deliveryTypeId: result.deliveryTypeId!,
      comment: result.comment,
      expectedAt: result.expectedAt,
      files: result.files,
    );
    if (!mounted || !success) return;
    showSuccessMessage(context: context, content: context.localizations.deliverySaved);
  }

  Future<void> _openDetails(DeliveryRecord item) async {
    await context.push<bool>('${context.currentPath}/delivery-details', extra: item);
    if (!mounted) return;
    context.read<DeliveryListBloc>().add(const RefreshDeliveryListQuietly());
  }

  Future<void> _openFilter({required bool showSiteFilter}) async {
    final bloc = context.read<DeliveryListBloc>();
    final result = await showDeliveryFilterSheet(
      context: context,
      selectedStatus: bloc.statusFilter,
      selectedTypeId: bloc.deliveryTypeId,
      selectedSiteId: bloc.siteManagementId,
      fromDate: bloc.fromDate,
      toDate: bloc.toDate,
      showSiteFilter: showSiteFilter,
      isFilterApplied: bloc.isFilterApplied,
      onClear: () => bloc.add(const ApplyDeliveryFilters()),
    );
    if (result == null || !mounted) return;
    bloc.add(
      ApplyDeliveryFilters(
        status: result.status,
        deliveryTypeId: result.deliveryTypeId,
        siteManagementId: result.siteManagementId,
        fromDate: result.fromDate,
        toDate: result.toDate,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bloc = context.read<DeliveryListBloc>();
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((bloc) => bloc.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((bloc) => bloc.state.rolePermissionList);
    final isGuard = userType == UserType.guard;
    final isClient = userType == UserType.siteManagement;
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deliveryList.key);
    final canViewDetails = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deliveryView.key);
    final showSiteFilter =
        userType == UserType.company || userType == UserType.companyRole || userType == UserType.siteSupervisor;
    final mediaQueryPadding = context.mediaQueryPadding;

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.deliveryTitle),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.deliveryTitle),
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.medium, Spacing.large, Spacing.small),
              child: Column(
                children: [
                  BlocSelector<DeliveryListBloc, PaginationListState<DeliveryRecord>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchDeliveryList(value)),
                        onTapFilter: () => _openFilter(showSiteFilter: showSiteFilter),
                      );
                    },
                  ),
                  if (isGuard || isClient) ...[
                    const Gap(Spacing.medium),
                    Align(
                      alignment: AlignmentDirectional.centerEnd,
                      child: ElevatedButton(
                        onPressed: () => _openCreate(isClient ? DeliveryFormMode.expectDelivery : DeliveryFormMode.reportReceived),
                        style: ElevatedButtonPrimaryStyle(context, expanded: false),
                        child: Text(isClient ? l10n.deliveryExpect : l10n.deliveryReport),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            Expanded(
              child: BlocBuilder<DeliveryListBloc, PaginationListState<DeliveryRecord>>(
                builder: (context, state) {
                  final loadError = state.error;
                  if (loadError != null && state.data.isEmpty && !state.loading) {
                    return Center(
                      child: DataErrorView(error: loadError, onRetry: () => bloc.add(const RefreshPaginationList())),
                    );
                  }
                  if (state.loading && state.data.isEmpty) {
                    return const Center(child: LoadingIndicator());
                  }
                  if (state.data.isEmpty) {
                    return EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                      title: l10n.deliveryEmptyTitle,
                      description: l10n.deliveryEmptyDesc,
                    );
                  }
                  final languageCode = context.read<CommonRepository>().getLanguageCode() ?? 'en';
                  final timeZone = context.read<CommonRepository>().getCompanyTimeZone();
                  return RefreshIndicator(
                    onRefresh: () {
                      bloc.add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                      child: CustomScrollView(
                        slivers: [
                          SliverPadding(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                            sliver: SliverList.separated(
                              itemCount: state.data.length,
                              separatorBuilder: (_, _) => const Gap(Spacing.medium),
                              itemBuilder: (context, index) {
                                final item = state.data[index];
                                return _DeliveryCard(
                                  item: item,
                                  typeTitle: item.deliveryType?.titleFor(languageCode) ?? '',
                                  when: formatDeliveryWhen(item.expectedAt ?? item.createdAt, timeZone, languageCode),
                                  showSite: !isClient,
                                  onTap: canViewDetails ? () => _openDetails(item) : () {},
                                );
                              },
                            ),
                          ),
                          if (!state.reachAtEnd && state.data.isNotEmpty)
                            const SliverToBoxAdapter(
                              child: Padding(
                                padding: EdgeInsets.all(Spacing.medium),
                                child: LoadingIndicator(size: 30),
                              ),
                            ),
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
}

class _DeliveryCard extends StatelessWidget {
  const _DeliveryCard({
    required this.item,
    required this.typeTitle,
    required this.when,
    required this.showSite,
    required this.onTap,
  });

  final DeliveryRecord item;
  final String typeTitle;
  final String when;
  final bool showSite;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return CommonCard(
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      typeTitle.isEmpty ? l10n.deliveryTitle : typeTitle,
                      style: context.textTheme.titleSmall,
                    ),
                  ),
                  _StatusBadge(status: item.status, label: deliveryStatusLabel(l10n, item.status)),
                ],
              ),
              const Gap(Spacing.xSmall),
              Text(deliveryOriginLabel(l10n, item.origin), style: context.textTheme.bodySmall),
              if (item.comment.trim().isNotEmpty) ...[
                const Gap(Spacing.xSmall),
                Text(item.comment, maxLines: 2, overflow: TextOverflow.ellipsis),
              ],
              if (when.isNotEmpty) ...[
                const Gap(Spacing.xSmall),
                Text(when, style: context.textTheme.bodySmall),
              ],
              if (showSite && (item.site?.name ?? '').isNotEmpty) ...[
                const Gap(Spacing.xSmall),
                Text('${l10n.deliverySite}: ${item.site!.name}', style: context.textTheme.bodySmall),
              ],
              if ((item.guard?.name ?? '').isNotEmpty) ...[
                const Gap(Spacing.xSmall),
                Text('${l10n.deliveryGuard}: ${item.guard!.name}', style: context.textTheme.bodySmall),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.status, required this.label});

  final int status;
  final String label;

  @override
  Widget build(BuildContext context) {
    final color = deliveryStatusColor(status) ?? context.colorScheme.primary;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: Spacing.xSmall),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.2),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.applyOpacity(0.2)),
      ),
      child: Text(label, style: context.textTheme.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600)),
    );
  }
}
