import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/repository/send_notification_repository.dart';
import 'package:security_saas/src/data/services/network/response/send_notification_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/logic/send_notification_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/logic/send_notification_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/logic/send_notification_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/view/send_notification_view_dialog.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class SendNotificationListScreen extends StatelessWidget {
  const SendNotificationListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SendNotificationListBloc(
        const SendNotificationListState(),
        sendNotificationRepository: RepositoryProvider.of<SendNotificationRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _SendNotificationListView(),
    );
  }
}

class _SendNotificationListView extends StatefulWidget {
  const _SendNotificationListView();

  @override
  State<_SendNotificationListView> createState() => _SendNotificationListViewState();
}

class _SendNotificationListViewState extends State<_SendNotificationListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final list = context.select<SendNotificationListBloc, List<SendNotificationData>>((value) => value.state.data);
    final bloc = context.read<SendNotificationListBloc>();
    final loading = context.select<SendNotificationListBloc, bool>((value) => value.state.loading);
    final error = context.select<SendNotificationListBloc, Object?>((value) => value.state.error);
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isCompanyRole = userType == UserType.companyRole;
    final canView = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.companySendNotificationList.key);
    final canAdd =
        canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.companySendNotificationAdd.key));

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.sendNotification),
        body: const AccessDeniedView(),
      );
    }

    Widget buildBody() {
      if (loading && list.isEmpty) {
        return ListView.separated(
          physics: const AlwaysScrollableScrollPhysics(),
          separatorBuilder: (context, index) => const Gap(Spacing.large),
          padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.normal),
          itemCount: 8,
          shrinkWrap: true,
          itemBuilder: (_, _) => const SendNotificationListItemShimmer(),
        );
      }

      if (error != null && list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.sendNotificationLoadError,
          description: l10n.pleaseTryAgainLater,
        );
      }

      if (list.isEmpty) {
        return EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noSendNotificationsFound,
          description: l10n.noSendNotificationsFoundDesc,
        );
      }

      return Scrollbar(
        child: CustomScrollView(
          slivers: [
            SliverSendNotificationList(
              itemCount: list.length,
              itemBuilder: (context, index) => SendNotificationListItemView(
                data: list[index],
                index: index + 1,
                onTap: () => showSendNotificationViewDialog(context, list[index]),
                onTapResend: canAdd
                    ? () => onResendNotificationConfirmation(
                  context,
                  onTap: () {
                    final notifId = list[index].id;
                    if (notifId == null || notifId.isEmpty) return;
                    bloc.add(
                      ResendSendNotificationEvent(
                        notifId,
                        onSuccess: () {
                          showSuccessMessage(
                            context: context,
                            content: l10n.notificationResentSuccessfully,
                          );
                        },
                      ),
                    );
                  },
                )
                    : null,
              ),
            ),
            _buildBottomLoader(context, list),
            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.sendNotification),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () async {
                final result = await context.push<bool>('${context.currentPath}/add-send-notification');
                if (result == true && context.mounted) {
                  context.read<SendNotificationListBloc>().add(const RefreshPaginationList());
                }
              },
            )
          : null,
      body: SafeArea(
        top: false,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Spacing.large).copyWith(top: Spacing.xMedium),
              child: SearchTextField(
                controller: _searchController,
                onChanged: (value) => bloc.add(SearchSendNotificationList(value)),
              ),
            ),
            Expanded(
              child: RefreshIndicator(
                displacement: mediaQueryPadding.top + Spacing.small,
                onRefresh: () {
                  bloc.add(const RefreshPaginationList());
                  return Future.value();
                },
                child: LoadMoreListener(
                  onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                  child: buildBody(),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBottomLoader(BuildContext context, List<SendNotificationData> list) {
    final reachAtEnd = context.select<SendNotificationListBloc, bool>((value) => value.state.reachAtEnd);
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
  }
}
