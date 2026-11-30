import 'dart:io';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_conversation/logic/ticket_conversation_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class CreateTicketView extends StatelessWidget {
  const CreateTicketView({super.key});

  void _onStatusChanged(BuildContext context, TicketConversationState state) {
    if (state.progressStatus case ProgressStatusSuccess<bool>()) {
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final userData = context.read<UserProfileBloc>().state.data;
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final requiresAssignRole = userType == UserType.guard || userType == UserType.siteSupervisor;

    return BlocProvider(
      create: (context) => TicketConversationCubit(
        supportRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
        amazonRepository: RepositoryProvider.of(context),
        environment: DependencyHelper.instance.get(),
        socketClientService: DependencyHelper.instance.get(),
        localStorageService: DependencyHelper.instance.get(),
        requiresAssignRole: requiresAssignRole,
      ),
      child: BlocListener<TicketConversationCubit, TicketConversationState>(
        listener: _onStatusChanged,
        listenWhen: (previous, current) => previous.progressStatus != current.progressStatus,
        child: const _CreateTicketView(),
      ),
    );
  }
}

class _CreateTicketView extends StatefulWidget {
  const _CreateTicketView();

  @override
  State<_CreateTicketView> createState() => _CreateTicketViewState();
}

class _CreateTicketViewState extends State<_CreateTicketView> {
  late final TicketConversationCubit cubit = BlocProvider.of(context);

  final TextEditingController titleController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (cubit.requiresAssignRole) {
        cubit.getSupportRolesList();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.createNewTicket),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<TicketConversationCubit, TicketConversationState, ({bool isValid})>(
          selector: (state) => (isValid: state.isValid),
          builder: (context, data) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: data.isValid ? () => cubit.onCreateTicket(subject: titleController.text) : null,
              child: Text(
                l10n.submit,
                style: context.textTheme.bodyMedium?.copyWith(
                  color: context.colorScheme.onPrimary,
                  fontWeight: FontWeight.w600,
                ),
              ),
            );
          },
        ),
      ),
      body: _CreateTicketContent(titleController: titleController, messageController: cubit.messageController),
    );
  }
}

class _CreateTicketContent extends StatefulWidget {
  final TextEditingController titleController;
  final TextEditingController messageController;

  const _CreateTicketContent({required this.titleController, required this.messageController});

  @override
  State<_CreateTicketContent> createState() => _CreateTicketContentState();
}

class _CreateTicketContentState extends State<_CreateTicketContent> {
  late final TicketConversationCubit cubit = BlocProvider.of(context);
  final FocusNode _assignRoleFocusNode = FocusNode();

  @override
  void dispose() {
    _assignRoleFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return BlocBuilder<TicketConversationCubit, TicketConversationState>(
      builder: (context, state) {
        return Padding(
          padding: PaddingValue.large,
          child: Align(
            alignment: Alignment.topCenter,
            child: SizedBox(
              width: 640,
              child: CustomScrollView(
                shrinkWrap: true,
                slivers: [
                  SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(l10n.ticketTitle),
                        const Gap(Spacing.medium),
                        BlocSelector<TicketConversationCubit, TicketConversationState, ExtraInput>(
                          selector: (state) => state.title,
                          builder: (context, title) {
                            return CommonTextField(
                              controller: widget.titleController,
                              hintText: l10n.pleaseEnterTicketTitle,
                              textInputAction: TextInputAction.next,
                              maxLength: 100,
                              onChanged: (p0) => cubit.titleOnChange(p0),
                              errorText: title.getErrorMessage(context),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  SliverToBoxAdapter(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Gap(Spacing.normal),
                        Text(l10n.writeMessage),
                        const Gap(Spacing.medium),
                        BlocSelector<TicketConversationCubit, TicketConversationState, ExtraInput>(
                          selector: (state) => state.subTitle,
                          builder: (context, subTitle) {
                            return CommonTextField(
                              textInputAction: TextInputAction.done,
                              controller: widget.messageController,
                              hintText: l10n.pleaseEnterMessageHere,
                              maxLines: 8,
                              maxLength: 2000,
                              onChanged: (p0) => cubit.subTitleOnChange(p0),
                              errorText: subTitle.getErrorMessage(context),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                  if (state.requiresAssignRole)
                    SliverToBoxAdapter(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          const Gap(Spacing.normal),
                          InputFieldDecoration(
                            labelText: l10n.assignTo,
                            child:
                                BlocSelector<
                                  TicketConversationCubit,
                                  TicketConversationState,
                                  ({
                                    ExtraInput assignRole,
                                    List<String> roleNames,
                                    bool isRolesLoading,
                                    bool rolesLoadFailed,
                                  })
                                >(
                                  selector: (state) => (
                                    assignRole: state.assignRole,
                                    roleNames: state.supportRoleList
                                        .map((role) => role.roleName ?? '')
                                        .where((name) => name.isNotEmpty)
                                        .toList(),
                                    isRolesLoading: state.isRolesLoading,
                                    rolesLoadFailed: state.rolesLoadFailed,
                                  ),
                                  builder: (context, value) {
                                    final assignRole = value.assignRole;
                                    return CustomDropDown<String>(
                                      key: ValueKey('${value.roleNames.length}_${value.isRolesLoading}'),
                                      items: value.roleNames,
                                      focus: _assignRoleFocusNode,
                                      value: assignRole.value.isEmpty ? null : assignRole.value,
                                      hintText: l10n.selectRole,
                                      canPick: !value.isRolesLoading,
                                      noDataText: value.rolesLoadFailed ? l10n.noDataFound : l10n.noDataFound,
                                      onChanged: value.isRolesLoading
                                          ? (_) {}
                                          : (selectedRole) => cubit.assignRoleOnChange(selectedRole ?? ''),
                                    );
                                  },
                                ),
                          ),
                        ],
                      ),
                    ),
                  const SliverGap(Spacing.large),
                  if (state.filePathList.isNotEmpty) ...[
                    const BuildFileGrid(),
                  ] else ...[
                    UploadFileButton(
                      onSubmitPressed: () {
                        storagePermission(context, () async {
                          List<dynamic>? files = await pickFiles(
                            context: context,
                            allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'mp4', 'mov', 'mkv'],
                            allowMultiple: true,
                            maxFilesCount: 5,
                            maxFileSizeMb: 30,
                            currentFileCount: state.filePathList.length,
                          );
                          if (context.mounted && (files).isNotEmpty) {
                            context.read<TicketConversationCubit>().addToFiles(files);
                            FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                          }
                        });
                      },
                    ),
                  ],
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class BuildFileGrid extends StatelessWidget {
  const BuildFileGrid({super.key});

  @override
  Widget build(BuildContext context) {
    late final TicketConversationCubit cubit = BlocProvider.of(context);
    final colorScheme = context.colorScheme;

    return BlocBuilder<TicketConversationCubit, TicketConversationState>(
      builder: (context, state) {
        return SliverGrid.builder(
          itemCount: state.filePathList.length >= 5 ? 5 : state.filePathList.length + 1,
          gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
            maxCrossAxisExtent: 150,
            crossAxisSpacing: 16,
            mainAxisSpacing: 16,
            childAspectRatio: 1,
          ),
          itemBuilder: (context, index) {
            if (index == state.filePathList.length && state.filePathList.length < 5) {
              return AddMoreFileButton(
                onSubmitPressed: () {
                  storagePermission(context, () async {
                    List<dynamic>? files = await pickFiles(
                      context: context,
                      allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp', 'mp4', 'mov', 'mkv'],
                      allowMultiple: true,
                      maxFilesCount: 5,
                      maxFileSizeMb: 30,
                      currentFileCount: state.filePathList.length,
                    );
                    if (context.mounted && (files).isNotEmpty) {
                      context.read<TicketConversationCubit>().addToFiles(files);
                      FocusManager.instance.primaryFocus?.requestFocus(FocusNode());
                    }
                  });
                },
              );
            }
            final filePath = state.filePathList[index].path;
            bool hasImage = (filePath as String).isImage;
            bool hasVideo = (filePath).isVideo;

            return Material(
              borderRadius: ShapeBorderRadius.normal,
              child: Stack(
                children: [
                  if (hasImage) ...[
                    ClipRRect(
                      borderRadius: ShapeBorderRadius.normal,
                      child: Image.file(
                        File(filePath),
                        width: context.width,
                        height: context.height,
                        fit: BoxFit.cover,
                      ),
                    ),
                  ] else if (hasVideo) ...[
                    Container(
                      padding: PaddingValue.small,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        border: Border.all(color: context.colorScheme.onSurfaceVariant),
                        borderRadius: ShapeBorderRadius.medium,
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          SvgImageFromAsset(
                            SvgIcons.icnPlayFill,
                            color: context.colorScheme.primary,
                            width: 30,
                            height: 30,
                          ),
                          const Gap(Spacing.small),
                          Flexible(child: Text(filePath.split('/').last, maxLines: 1, overflow: TextOverflow.ellipsis)),
                        ],
                      ),
                    ),
                  ] else ...[
                    PickedPdfView(filePath: filePath),
                  ],
                  Positioned(
                    right: 4,
                    top: 4,
                    child: InkWell(
                      borderRadius: ShapeBorderRadius.normal,
                      onTap: () {
                        cubit.removeImage(index);
                      },
                      child: Container(
                        padding: const EdgeInsets.all(2),
                        decoration: BoxDecoration(shape: BoxShape.circle, color: colorScheme.onPrimary),
                        child: Icon(Icons.clear, size: 16, color: colorScheme.onSurface),
                      ),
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
}

class AddMoreFileButton extends StatelessWidget {
  final VoidCallback onSubmitPressed;

  const AddMoreFileButton({super.key, required this.onSubmitPressed});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return InkWell(
      borderRadius: ShapeBorderRadius.normal,
      onTap: onSubmitPressed,
      child: Container(
        padding: PaddingValue.small,
        decoration: BoxDecoration(
          borderRadius: ShapeBorderRadius.normal,
          color: context.theme.colorScheme.surfaceContainerHighest,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            SvgImageFromAsset.square(
              size: 30,
              SvgIcons.icnUploadImage,
              fit: BoxFit.cover,
              color: context.colorScheme.onSurface,
            ),
            const Gap(Spacing.small),
            Text(l10n.uploadFile, maxLines: 2, overflow: TextOverflow.ellipsis),
          ],
        ),
      ),
    );
  }
}

class UploadFileButton extends StatelessWidget {
  final VoidCallback onSubmitPressed;

  const UploadFileButton({super.key, required this.onSubmitPressed});

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return SliverToBoxAdapter(
      child: ListTile(
        tileColor: context.colorScheme.surfaceContainerHighest,
        onTap: onSubmitPressed,
        shape: OutlineInputBorder(
          borderSide: BorderSide(color: context.colorScheme.outline),
          borderRadius: ShapeBorderRadius.small,
        ),
        contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
        leading: SvgImageFromAsset(SvgIcons.icnUploadDocument, color: context.colorScheme.primary),
        title: Text(l10n.uploadFile, style: context.textTheme.bodyMedium?.copyWith(fontSize: 16)),
        subtitle: Padding(
          padding: const EdgeInsetsDirectional.only(top: Spacing.xSmall),
          child: Text(
            l10n.uploadPdfJpegPngJpgWebpMp4MovOrMkv,
            style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface),
          ),
        ),
      ),
    );
  }
}
