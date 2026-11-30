import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/logic/alert_history_bloc.dart';
import 'package:security_saas/src/presentation/ui/sos/alert_history/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';

class AlertHistoryView extends StatelessWidget {
  const AlertHistoryView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AlertHistoryBloc(guardRepository: RepositoryProvider.of<GuardRepository>(context)),
      child: const _AlertHistoryBody(),
    );
  }
}

class _AlertHistoryBody extends StatefulWidget {
  const _AlertHistoryBody();

  @override
  State<_AlertHistoryBody> createState() => _AlertHistoryBodyState();
}

class _AlertHistoryBodyState extends State<_AlertHistoryBody> {
  final isExportingNotifier = ValueNotifier<bool>(false);

  @override
  void dispose() {
    isExportingNotifier.dispose();
    super.dispose();
  }

  Future<void> _onTapFilter(BuildContext context) async {
    final bloc = context.read<AlertHistoryBloc>();
    final result = await showAlertHistoryFilterDialog(
      context: context,
      fromDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.startDate)),
      toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.endDate)),
      onClearFilter: bloc.isFilterApplied
          ? () => bloc.add(const ClearAlertHistoryFilters())
          : null,
    );
    if (result == null) return;
    bloc.add(ApplyAlertHistoryFilter(fromDate: result['fromDate'], toDate: result['toDate']));
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.sosList.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.sosAlertHistoryTitle),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(
        title: l10n.sosAlertHistoryTitle,
        action: [
          BlocSelector<AlertHistoryBloc, PaginationListState<SosHistoryResponse>, bool>(
            selector: (state) => context.read<AlertHistoryBloc>().isFilterApplied,
            builder: (context, isFilterApplied) {
              return IconButton(
                onPressed: () => _onTapFilter(context),
                icon: Badge(
                  isLabelVisible: isFilterApplied,
                  smallSize: 7,
                  backgroundColor: context.colorScheme.error,
                  alignment: const Alignment(1.1, -1.1),
                  child: SvgImageFromAsset.square(
                    SvgIcons.icnFilter,
                    size: 20,
                    color: isFilterApplied
                        ? context.colorScheme.primary
                        : context.colorScheme.onPrimaryContainer,
                  ),
                ),
              );
            },
          ),
          BlocBuilder<AlertHistoryBloc, PaginationListState<SosHistoryResponse>>(
            builder: (context, state) {
              if (state.data.isEmpty) return const SizedBox.shrink();
              return ExportPopupMenuButton(
                isExportingNotifier: isExportingNotifier,
                onSelected: (exportType) {
                  context.read<AlertHistoryBloc>().add(
                    ExportAlertListEvent(
                      exportType: exportType,
                      onStart: () => isExportingNotifier.value = true,
                      onStop: () {
                        if (context.mounted) {
                          isExportingNotifier.value = false;
                        }
                      },
                      onSuccess: (filePath) => context.showExportSuccess(filePath),
                    ),
                  );
                },
              );
            },
          ),
        ],
      ),
      body: Builder(
        builder: (context) {
          final list = context.select<AlertHistoryBloc, List<SosHistoryResponse>>((b) => b.state.data);
          final mediaQueryPadding = context.mediaQueryPadding;
          final commonRepository = RepositoryProvider.of<CommonRepository>(context);
          final timezone = commonRepository.getCompanyTimeZone();

          return list.isEmpty
              ? SafeArea(
            child: EmptyStateView<AlertHistoryBloc>(
              loadingWidget: ListView.separated(
                padding: PaddingValue.large,
                itemCount: 8,
                physics: const NeverScrollableScrollPhysics(),
                shrinkWrap: true,
                itemBuilder: (context, i) => const AlertHistoryShimmer(),
                separatorBuilder: (context, i) => const Gap(Spacing.large),
              ),
              onRetry: () => context.read<AlertHistoryBloc>().add(const FetchPaginationList()),
              placeholder: EmptyDataView(
                icon: LottieBuilder.asset(LottieFiles.emptyList, height: 200, fit: BoxFit.cover),
                title: l10n.sosAlertHistoryEmptyTitle,
                description: l10n.sosAlertHistoryEmptyDescription,
              ),
            ),
          )
              : SafeArea(
            top: false,
            child: Scrollbar(
              child: RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  context.read<AlertHistoryBloc>().add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => context.read<AlertHistoryBloc>().add(const LoadMorePaginationList()),
                  child: Builder(
                    builder: (context) {
                      final groupedList = groupSosHistory(list, timezone, context);
                      return CustomScrollView(
                        slivers: [
                          const SliverGap(Spacing.small),
                          for (final group in groupedList) ...[
                            if (group.label.isNotEmpty)
                              SliverToBoxAdapter(
                                child: Padding(
                                  padding: const EdgeInsets.only(
                                    left: Spacing.large,
                                    right: Spacing.large,
                                    top: Spacing.medium,
                                    bottom: Spacing.xSmall,
                                  ),
                                  child: Text(
                                    group.label,
                                    style: context.textTheme.labelLarge?.copyWith(
                                      color: context.colorScheme.onSurfaceVariant,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                              ),
                            SliverPadding(
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: group.items.length,
                                itemBuilder: (context, index) => AlertHistoryRow(item: group.items[index]),
                                separatorBuilder: (context, i) => const Gap(Spacing.medium),
                              ),
                            ),
                          ],
                          Builder(
                            builder: (context) {
                              final reachAtEnd = context.select<AlertHistoryBloc, bool>((b) => b.state.reachAtEnd);
                              final showLoaderMore = !reachAtEnd && list.isNotEmpty;

                              return SliverVisibility(
                                visible: showLoaderMore,
                                sliver: const SliverMainAxisGroup(
                                  slivers: [
                                    SliverPadding(
                                      padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                      sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                    ),
                                  ],
                                ),
                              );
                            },
                          ),
                          SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                        ],
                      );
                    },
                  ),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

class SosHistoryGroup {
  final String label;
  final List<SosHistoryResponse> items;

  SosHistoryGroup({required this.label, required this.items});
}

List<SosHistoryGroup> groupSosHistory(
  List<SosHistoryResponse> historyList,
  String timezone,
  BuildContext context,
) {
  final grouped = <String, List<SosHistoryResponse>>{};
  final commonRepo = RepositoryProvider.of<CommonRepository>(context);
  final lang = commonRepo.getLanguageCode() ?? 'en';
  final now = getTimezoneCurrentDate(timezone);
  final today = DateTime(now.year, now.month, now.day);
  final yesterday = today.subtract(const Duration(days: 1));

  for (final item in historyList) {
    final dateTime = item.alertTime ?? item.createdAt;
    final String label;
    if (dateTime != null) {
      final localDt = dateTime.toCompanyTimeZone(timezone);
      final itemDate = DateTime(localDt.year, localDt.month, localDt.day);

      if (itemDate.year == today.year && itemDate.month == today.month && itemDate.day == today.day) {
        label = context.localizations.today;
      } else if (itemDate.year == yesterday.year && itemDate.month == yesterday.month && itemDate.day == yesterday.day) {
        label = context.localizations.yesterday;
      } else {
        label = DateFormat('dd MMM yyyy', lang).format(itemDate);
      }
    } else {
      label = '';
    }
    grouped.putIfAbsent(label, () => []).add(item);
  }

  return grouped.entries.map((e) => SosHistoryGroup(label: e.key, items: e.value)).toList();
}
