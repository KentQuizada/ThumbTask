const ValidationError = require('../utils/ValidationError');

function createMemberController({ memberService }) {
  return {
    async index(req, res) {
      res.render('members/index', { title: 'Team Members', members: await memberService.list() });
    },

    newForm(req, res) {
      res.render('members/form', { title: 'New Member', member: {}, errors: {}, action: '/members', method: 'POST' });
    },

    async create(req, res) {
      try {
        await memberService.create(req.body);
        res.redirect('/members?msg=created');
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        res.status(422).render('members/form', { title: 'New Member', member: req.body, errors: err.errors, action: '/members', method: 'POST' });
      }
    },

    async editForm(req, res, next) {
      const member = await memberService.get(req.params.id);
      if (!member) return next();
      res.render('members/form', { title: 'Edit Member', member, errors: {}, action: `/members/${member.id}`, method: 'PUT' });
    },

    async update(req, res, next) {
      try {
        const member = await memberService.update(req.params.id, req.body);
        if (!member) return next();
        res.redirect('/members?msg=updated');
      } catch (err) {
        if (!(err instanceof ValidationError)) throw err;
        res.status(422).render('members/form', { title: 'Edit Member', member: { ...req.body, id: req.params.id }, errors: err.errors, action: `/members/${req.params.id}`, method: 'PUT' });
      }
    },

    async destroy(req, res) {
      await memberService.remove(req.params.id);
      res.redirect('/members?msg=deleted');
    },
  };
}

module.exports = { createMemberController };
