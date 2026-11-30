import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill/flutter_quill.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_quill_editor.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_state.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class LegalDataDetailsView extends StatelessWidget {
  final LegalDataRequest? args;

  const LegalDataDetailsView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    final title = args?.type == LegalData.privacyPolicy.value
        ? context.localizations.privacyPolicy
        : args?.type == LegalData.termsAndConditions.value
        ? context.localizations.termsAndConditions
        : args?.type == LegalData.endUserLicense.value
        ? context.localizations.endUserLicense
        : context.localizations.privacyPolicy;

    return BlocProvider(
      create: (context) => AddLegalDataCubit(
        args: args,
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: _LegalDataDetailsView(title: title, args: args),
    );
  }
}

class _LegalDataDetailsView extends StatefulWidget {
  final String title;
  final LegalDataRequest? args;

  const _LegalDataDetailsView({required this.title, required this.args});

  @override
  State<_LegalDataDetailsView> createState() => _LegalDataViewDetailstate();
}

class _LegalDataViewDetailstate extends State<_LegalDataDetailsView> with TickerProviderStateMixin {
  static const _languages = [Language.english, Language.arabic, Language.hindi, Language.urdu];

  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    final cubit = context.read<AddLegalDataCubit>();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final currentIndex = _languages.indexWhere((language) => language.languageCode == commonRepo.getLanguageCode());
    _tabController = TabController(
      length: _languages.length,
      vsync: this,
      initialIndex: currentIndex < 0 ? 0 : currentIndex,
    );

    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getLegalDataDetails(
        cubit.state.args?.type ?? LegalData.privacyPolicy.value,
        language: _languages[_tabController.index].languageCode,
      );
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.companyCmsPageView.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: widget.title),
        body: const AccessDeniedView(),
      );
    }
    return Scaffold(
      appBar: CustomAppBar(title: widget.title),
      body: SafeArea(
        child: Column(
          children: [
            FillTabBar(
              isScrollable: true,
              labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
              controller: _tabController,
              tabs: [for (final language in _languages) Tab(text: language.name)],
              onTap: (value) {
                setState(() => _tabController.animateTo(value));
                context.read<AddLegalDataCubit>().getLegalDataDetails(
                  widget.args?.type ?? LegalData.privacyPolicy.value,
                  language: _languages[value].languageCode,
                );
              },
            ),
            Expanded(
              child: BlocSelector<
              AddLegalDataCubit,
              AddLegalDataState,
              ({ExtraInput legalData, quill.QuillController quillController, bool isLoading})
            >(
              selector: (state) => (
                legalData: state.legalData,
                quillController: state.legalDataQuillController,
                isLoading: state.isLoading,
              ),
              builder: (context, value) {
                return value.isLoading
                    ? const Center(child: LoadingIndicator())
                    : Padding(
                        padding: PaddingValue.large,
                        child: CommonCard(
                          color: context.colorScheme.surfaceContainerHighest,
                          child: Padding(
                            padding: const EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.small),
                            child: CommonQuillEditor(
                              heightFraction: 0.78,
                              controller: value.quillController,
                              placeholder: context.localizations.legalDataPlaceholder(widget.title),
                              onlyRead: true,
                              showToolbar: false,
                              linkActionPickerDelegate: (ctx, link, node) async {
                                final shouldLaunch = await showDialog<bool>(
                                  context: ctx,
                                  builder: (_) => AlertDialog(
                                    title: Text(ctx.localizations.openLink),
                                    content: Text(link),
                                    actions: [
                                      TextButton(
                                        onPressed: () => ctx.pop(false),
                                        child: Text(ctx.localizations.cancel),
                                      ),
                                      TextButton(
                                        onPressed: () => ctx.pop(true),
                                        child: Text(ctx.localizations.openLink),
                                      ),
                                    ],
                                  ),
                                );
                                return shouldLaunch == true ? LinkMenuAction.launch : LinkMenuAction.none;
                              },
                            ),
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
