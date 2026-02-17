import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/leave_policy_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/logic/add_leave_policy_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_policy/add_leave_policy/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../components/tab_bar.dart';
import '../../../../../logic/localization.dart';
import '../../../../../logic/user_profile/user_profile_bloc.dart';

class AddLeavePolicyView extends StatelessWidget {
  final LeavePolicyRequest? args;

  const AddLeavePolicyView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AddLeavePolicyState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.leavePolicyAddSuccess);
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = args?.leaveType == LeavePolicy.paid.value
        ? context.localizations.paidLeavePolicy
        : args?.leaveType == LeavePolicy.unpaid.value
        ? context.localizations.unpaidLeavePolicy
        : args?.leaveType == LeavePolicy.compOff.value
        ? context.localizations.compOffPolicy
        : args?.leaveType == LeavePolicy.floater.value
        ? context.localizations.floaterLeavePolicy
        : context.localizations.leavePolicy;
    return BlocProvider(
      create: (context) => AddLeavePolicyCubit(
        args: args,
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddLeavePolicyCubit, AddLeavePolicyState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _AddLeavePolicyView(title: title, args: args),
      ),
    );
  }
}

class _AddLeavePolicyView extends StatefulWidget {
  final String title;
  final LeavePolicyRequest? args;

  const _AddLeavePolicyView({required this.title, required this.args});

  @override
  State<_AddLeavePolicyView> createState() => _AddLeavePolicyViewState();
}

class _AddLeavePolicyViewState extends State<_AddLeavePolicyView> with TickerProviderStateMixin {
  late final TabController _tabController;
  @override
  void initState() {
    final cubit = context.read<AddLeavePolicyCubit>();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final userData = context.read<UserProfileBloc>().state.data;
      cubit.getLeavePolicy(
        cubit.state.args?.leaveType ?? LeavePolicy.paid.value!,
        userData?.userType == UserType.guard.value
            ? commonRepo.getLanguageCode() ?? ''
            : _tabController.index == 0
            ? Language.english.languageCode
            : Language.arabic.languageCode,
      );
    });
    _tabController = TabController(length: 2, vsync: this);
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    bool changePolicyPermission = {UserType.supervisor}.contains(userType)
        ? rolePermissionList.contains(RolePermissionEnum.leavePolicyUpsert.key)
        : true;
    return Scaffold(
      bottomNavigationBar: !changePolicyPermission || userType == UserType.guard
          ? null
          : BottomButtonView(
              child: BlocSelector<AddLeavePolicyCubit, AddLeavePolicyState, ({bool isValid, LeavePolicyRequest? args})>(
                selector: (state) => (isValid: state.isValid, args: state.args),
                builder: (context, value) {
                  return ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: !value.isValid
                        ? null
                        : () async => await context.read<AddLeavePolicyCubit>().addLeavePolicy(
                            value.args?.leaveType ?? LeavePolicy.paid.value!,
                            _tabController.index == 0 ? Language.english.languageCode : Language.arabic.languageCode,
                          ),
                    child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
                  );
                },
              ),
            ),
      appBar: CustomAppBar(title: widget.title),
      body: SafeArea(
        child: CustomScrollView(
          physics: const NeverScrollableScrollPhysics(),
          slivers: [
            if (userType != UserType.guard) ...[
              SliverToBoxAdapter(
                child: FillTabBar(
                  tabs: [
                    const Tab(text: 'English'),
                    const Tab(text: 'Arabic'),
                  ],
                  controller: _tabController,
                  onTap: (value) {
                    _tabController.animateTo(value);
                    if (value == 0) {
                      context.read<AddLeavePolicyCubit>().getLeavePolicy(
                        widget.args?.leaveType ?? LeavePolicy.paid.value!,
                        'en',
                      );
                    }
                    if (value == 1) {
                      context.read<AddLeavePolicyCubit>().getLeavePolicy(
                        widget.args?.leaveType ?? LeavePolicy.paid.value!,
                        'ar',
                      );
                    }
                  },
                ),
              ),
              SliverSafeArea(
                minimum: const EdgeInsets.all(Spacing.large),
                sliver: SliverFillRemaining(
                  child: TabBarView(
                    controller: _tabController,
                    physics: const NeverScrollableScrollPhysics(),
                    children: [
                      AddLeavePolicyEnglish(
                        changePolicyPermission: changePolicyPermission,
                        args: widget.args,
                        title: widget.title,
                      ),
                      AddLeavePolicyArabic(
                        changePolicyPermission: changePolicyPermission,
                        args: widget.args,
                        title: widget.title,
                      ),
                    ],
                  ),
                ),
              ),
            ] else ...[
              SliverSafeArea(
                minimum: const EdgeInsets.all(Spacing.large),
                sliver: SliverToBoxAdapter(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Center(
                        child: ConstrainedBox(
                          constraints: LayoutConstraints.forms,
                          child: Form(
                            child: IgnorePointer(
                              ignoring: !changePolicyPermission,
                              child: AddLeavePolicyForm(
                                title: widget.title,
                                args:
                                    widget.args ??
                                    LeavePolicyRequest(
                                      leaveType: widget.args?.leaveType ?? LeavePolicy.paid.value!,
                                      lang: widget.args?.lang,
                                    ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class AddLeavePolicyEnglish extends StatelessWidget {
  final bool changePolicyPermission;
  final LeavePolicyRequest? args;
  final String title;

  const AddLeavePolicyEnglish({super.key, required this.changePolicyPermission, this.args, required this.title});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: ConstrainedBox(
              constraints: LayoutConstraints.forms,
              child: Form(
                child: IgnorePointer(
                  ignoring: !changePolicyPermission,
                  child: AddLeavePolicyForm(
                    title: title,
                    args: args ?? LeavePolicyRequest(leaveType: args?.leaveType ?? LeavePolicy.paid.value!, lang: 'en'),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class AddLeavePolicyArabic extends StatelessWidget {
  final bool changePolicyPermission;
  final LeavePolicyRequest? args;
  final String title;

  const AddLeavePolicyArabic({super.key, required this.changePolicyPermission, this.args, required this.title});

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: ConstrainedBox(
              constraints: LayoutConstraints.forms,
              child: Form(
                child: IgnorePointer(
                  ignoring: !changePolicyPermission,
                  child: AddLeavePolicyForm(
                    title: title,
                    args: args ?? LeavePolicyRequest(leaveType: args?.leaveType ?? LeavePolicy.paid.value!, lang: 'ar'),
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
