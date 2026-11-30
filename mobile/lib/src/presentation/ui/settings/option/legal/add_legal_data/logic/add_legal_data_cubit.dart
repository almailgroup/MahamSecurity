import 'package:flutter/material.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:flutter_quill_delta_from_html/parser/html_to_delta.dart';
import 'package:html/parser.dart' as html_parser;
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/request/legal_data_request.dart';
import 'package:security_saas/src/presentation/ui/settings/option/legal/add_legal_data/logic/add_legal_data_state.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:vsc_quill_delta_to_html/vsc_quill_delta_to_html.dart';

base class AddLegalDataCubit extends BaseCubit<AddLegalDataState> {
  AddLegalDataCubit({this.args, required CompanyRepository companyRepository, required LoadingHandler loadingHandler})
    : _loadingHandler = loadingHandler,
      _companyRepository = companyRepository,
      super(AddLegalDataState(args: args, legalDataQuillController: quill.QuillController.basic()));

  final LegalDataRequest? args;
  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;
  final Map<String, quill.QuillController> _controllersByLanguage = {};
  final List<quill.QuillController> _retiredControllers = [];
  String? _activeLanguage;

  void onPolicyChanged(String value) {
    emit(state.copyWith(legalData: ExtraInput.dirty(value, maxLength: 10000)));
  }

  void _listenToController(String language, quill.QuillController controller) {
    controller.changes.listen((_) {
      if (isClosed || _activeLanguage != language) return;
      onPolicyChanged(controller.document.toPlainText().trim());
    });
  }

  void _showLanguage(quill.QuillController controller) {
    final plainText = controller.document.toPlainText().trim();
    emit(
      state.copyWith(
        legalData: plainText.isEmpty ? const ExtraInput.pure() : ExtraInput.dirty(plainText, maxLength: 10000),
        legalDataQuillController: controller,
      ),
    );
  }

  Future<void> getLegalDataDetails(int leaveType, {String? language}) async {
    emit(state.copyWith(isLoading: true));
    try {
      final result = await processRequest(
        () => _companyRepository.getLegalData(type: leaveType, language: language ?? ''),
      );
      if (result != null) {
        final rawHtml = result.description ?? '';
        final delta = HtmlToDelta().convert(rawHtml, transformTableAsEmbed: false);
        final document = quill.Document.fromDelta(delta);
        final controller = quill.QuillController(
          document: document,
          selection: const TextSelection.collapsed(offset: 0),
        );
        final plainText = html_parser.parse(rawHtml).body?.text ?? '';
        emit(
          state.copyWith(legalData: ExtraInput.pure(plainText), legalDataQuillController: controller, isLoading: false),
        );
      } else {
        emit(state.copyWith(isLoading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(isLoading: false));
      handleError(error, stackTrace);
    }
  }

  Future<void> getLegalData(int leaveType, String language) async {
    _activeLanguage = language;
    final cached = _controllersByLanguage[language];
    if (cached != null) {
      _showLanguage(cached);
      return;
    }

    final controller = quill.QuillController.basic();
    _listenToController(language, controller);
    emit(state.copyWith(legalData: const ExtraInput.pure(), legalDataQuillController: controller));

    try {
      final result = await processRequest(
        () => _companyRepository.getLegalData(type: leaveType, language: language),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (isClosed || _activeLanguage != language || _controllersByLanguage.containsKey(language)) {
        _retiredControllers.add(controller);
        return;
      }

      final rawHtml = result?.description ?? '';
      if (rawHtml.isNotEmpty) {
        final delta = HtmlToDelta().convert(rawHtml, transformTableAsEmbed: false);
        controller.document = quill.Document.fromDelta(delta);
      }
      _controllersByLanguage[language] = controller;
      final plainText = controller.document.toPlainText().trim();
      emit(
        state.copyWith(
          legalData: plainText.isEmpty ? const ExtraInput.pure() : ExtraInput.dirty(plainText, maxLength: 10000),
          legalDataQuillController: controller,
        ),
      );
    } catch (error, stackTrace) {
      if (!_controllersByLanguage.containsValue(controller)) {
        _retiredControllers.add(controller);
      }
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    for (final controller in [..._controllersByLanguage.values, ..._retiredControllers]) {
      controller.dispose();
    }
    if (!_controllersByLanguage.containsValue(state.legalDataQuillController)) {
      state.legalDataQuillController.dispose();
    }
    return super.close();
  }

  Future<void> addLegalData(int leaveType, String language) async {
    if (!state.isValid) return;

    emit(state.copyWith(status: const ProgressStatus.processing()));

    try {
      final deltaJson = state.legalDataQuillController.document.toDelta().toJson();
      final converter = QuillDeltaToHtmlConverter(deltaJson, ConverterOptions.forEmail());
      final htmlDescription = converter.convert();
      final result = await processRequest(
        () => _companyRepository.addLegalData(type: leaveType, description: htmlDescription, language: language),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
